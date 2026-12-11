import pytest

from tests.conftest import photo, report, sign_up

HERE = {"latitude": 28.61, "longitude": 77.21}


def points(client, headers):
    return client.get("/api/auth/me", headers=headers).json()["points"]


@pytest.fixture
def bob(client):
    return sign_up(client, "bob")


def nearby(client, headers, **params):
    return client.get("/api/reports/nearby", params={**HERE, **params}, headers=headers).json()


def test_nearby_lists_open_reports_of_that_kind_close_by(client, user, bob):
    report(client, user)
    found = nearby(client, bob, category="pothole")
    assert len(found) == 1 and found[0]["distance_m"] == 0
    assert not found[0]["yours"] and not found[0]["confirmed_by_you"] and "user_id" not in found[0]
    assert nearby(client, user)[0]["yours"]
    assert nearby(client, bob, category="waterlogging") == []
    assert nearby(client, bob, latitude=28.611) == []  # about 110 m away
    assert len(nearby(client, bob, latitude=28.611, radius=200)) == 1
    assert client.get("/api/reports/nearby", params={**HERE, "radius": 5000}, headers=bob).status_code == 422


def test_confirming_counts_once_and_earns_two_points(client, user, bob):
    report(client, user)
    assert client.post("/api/reports/1/confirm", json=HERE, headers=bob).json()["confirmations"] == 1
    assert client.post("/api/reports/1/confirm", json=HERE, headers=bob).status_code == 409
    assert points(client, bob) == 2
    assert nearby(client, bob)[0]["confirmed_by_you"]


def test_cannot_confirm_own_distant_fixed_or_missing_reports(client, user, bob, admin):
    report(client, user)
    far = {"latitude": 28.7, "longitude": 77.21}
    assert client.post("/api/reports/1/confirm", json=HERE, headers=user).status_code == 400
    assert client.post("/api/reports/1/confirm", json=far, headers=bob).status_code == 400
    assert client.post("/api/reports/9/confirm", json=HERE, headers=bob).status_code == 404
    client.patch("/api/admin/reports/1/status", json={"status": "resolved"}, headers=admin)
    assert client.post("/api/reports/1/confirm", json=HERE, headers=bob).status_code == 400
    assert nearby(client, bob) == []


def resolve(client, headers, **data):
    files = {"image": ("after.jpg", photo((0, 200, 0)), "image/jpeg")}
    return client.post("/api/admin/reports/1/resolve", files=files, data=data, headers=headers)


def test_resolving_with_a_photo_tells_the_reporter(client, user, admin, model_says):
    model_says["confidence"] = 0.3
    report(client, user, category="pothole")
    assert resolve(client, user).status_code == 403
    assert resolve(client, admin, note="Patched on Monday").status_code == 200

    mine = client.get("/api/reports/my", headers=user).json()[0]
    assert mine["status"] == "resolved" and mine["resolution_note"] == "Patched on Monday"
    assert mine["resolved_image_url"].endswith("after.jpg") and mine["resolved_at"]
    me = client.get("/api/auth/me", headers=user).json()
    assert me["new_resolutions"] == 1 and me["points"] == 10

    assert client.post("/api/reports/my/seen", headers=user).status_code == 204
    assert client.get("/api/auth/me", headers=user).json()["new_resolutions"] == 0


def test_reopening_removes_the_proof(client, user, admin):
    report(client, user)
    resolve(client, admin)
    client.patch("/api/admin/reports/1/status", json={"status": "pending"}, headers=admin)
    mine = client.get("/api/reports/my", headers=user).json()[0]
    assert mine["resolved_image_url"] is None and mine["resolved_at"] is None
