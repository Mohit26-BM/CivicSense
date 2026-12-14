from datetime import datetime, timedelta, timezone
import io
import urllib.error
from types import SimpleNamespace

import pytest

from app.services import bins
from app.services.priority import department, priority
from tests.conftest import photo, report

NOW = datetime(2026, 12, 14, tzinfo=timezone.utc)


def issue(category="pothole", status="pending", confirmations=0, days=0, length_cm=None):
    return SimpleNamespace(category=category, status=status, confirmations=confirmations,
                           created_at=NOW - timedelta(days=days), length_cm=length_cm)


def test_departments():
    assert department("pothole") == department("road_infrastructure") == "Roads"
    assert department("waterlogging") == "Drainage"
    assert department("other") == "General"


@pytest.mark.parametrize("report_, level, score", [
    (issue("broken_infrastructure"), "low", 2),
    (issue("pothole"), "medium", 3),
    (issue("pothole", confirmations=2), "high", 5),
    (issue("pothole", confirmations=20), "high", 6),       # confirmations stop counting at 3
    (issue("waste_dumping", days=8), "medium", 3),
    (issue("waste_dumping", days=20, length_cm=150), "high", 5),
    (issue("pothole", status="resolved", confirmations=3), None, 0),
])
def test_priority(report_, level, score):
    result = priority(report_, NOW)
    assert (result["level"], result["score"]) == (level, score)


def test_admin_list_is_ordered_and_filtered(client, user, admin, model_says):
    for shade, category in ((10, "broken_infrastructure"), (90, "pothole"), (170, "waterlogging")):
        model_says["category"] = category
        assert report(client, user, image=photo((shade, 40, 40)), latitude=str(28.6 + shade / 1000)).status_code == 200
    rows = client.get("/api/admin/reports", headers=admin).json()
    # pothole and waterlogging are equally urgent, so the older one is first; the low one is last
    assert [r["category"] for r in rows] == ["pothole", "waterlogging", "broken_infrastructure"]
    assert rows[0]["department"] == "Roads" and rows[0]["priority"] == "medium" and rows[0]["priority_reasons"]
    newest = client.get("/api/admin/reports?sort=newest", headers=admin).json()
    assert [r["category"] for r in newest] == ["waterlogging", "pothole", "broken_infrastructure"]
    drains = client.get("/api/admin/reports?department=Drainage", headers=admin).json()
    assert [r["category"] for r in drains] == ["waterlogging"]

    client.patch(f"/api/admin/reports/{rows[0]['id']}/status", json={"status": "resolved"}, headers=admin)
    after = client.get("/api/admin/reports", headers=admin).json()
    assert after[-1]["id"] == rows[0]["id"] and after[-1]["priority"] is None
    assert client.get("/api/admin/reports?sort=oldest", headers=admin).status_code == 422
    assert client.get("/api/admin/departments", headers=user).status_code == 403


def node(i, lat, lon, amenity="waste_basket", **tags):
    return {"id": i, "lat": lat, "lon": lon, "tags": {"amenity": amenity, **tags}}


@pytest.fixture
def map_service(monkeypatch):
    bins._cache.clear()
    asked = []
    elements = [node(1, 28.6150, 77.2100, "recycling", **{"recycling:glass_bottles": "yes", "recycling:paper": "no"}),
                node(2, 28.6140, 77.2091), node(3, 28.7000, 77.2090)]
    monkeypatch.setattr(bins, "fetch", lambda query: asked.append(query) or {"elements": elements})
    return asked


def test_bins_are_nearest_first_and_asked_once(client, user, map_service):
    url = "/api/places/bins?latitude=28.613912&longitude=77.209023&radius=1000"
    found = client.get(url, headers=user).json()["bins"]
    assert [b["key"] for b in found] == ["osm:2", "osm:1"]                      # the third is too far
    assert found[1]["kind"] == "Recycling point" and found[1]["takes"] == ["glass bottles"]
    client.get(url, headers=user)
    assert len(map_service) == 1                                   # cached
    assert "28.6037,77.1972" in map_service[0] and "28.613912" not in map_service[0]  # box round the rounded position
    assert client.get(url).status_code == 401
    assert client.get(url.replace("radius=1000", "radius=50000"), headers=user).status_code == 422


def test_bins_when_the_map_service_is_down(client, user, monkeypatch):
    bins._cache.clear()

    def down(query):
        raise OSError("no network")

    monkeypatch.setattr(bins, "fetch", down)
    response = client.get("/api/places/bins?latitude=28.6&longitude=77.2", headers=user)
    assert response.status_code == 200 and response.json() == {"bins": [], "map_ok": False}
    assert "no network" not in response.text


@pytest.mark.parametrize("code, tries", [(502, 2), (400, 1)])
def test_a_busy_map_server_is_tried_once_more(monkeypatch, code, tries):
    calls = []

    def answer(request, timeout):
        calls.append(1)
        if len(calls) == 1:
            raise urllib.error.HTTPError(request.full_url, code, "no", {}, None)
        return io.BytesIO(b'{"elements": []}')

    monkeypatch.setattr(bins, "RETRY_PAUSE", 0)
    monkeypatch.setattr(bins.urllib.request, "urlopen", answer)
    if tries == 2:
        assert bins.fetch("x") == {"elements": []}
    else:
        with pytest.raises(urllib.error.HTTPError):
            bins.fetch("x")
    assert len(calls) == tries
