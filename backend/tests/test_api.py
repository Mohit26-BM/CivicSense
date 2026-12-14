import io

import pytest
from jose import jwt
from PIL import Image
from pydantic import ValidationError

from app.core.config import Settings
from tests.conftest import photo, report


def points(client, headers):
    return client.get("/api/auth/me", headers=headers).json()["points"]


@pytest.mark.parametrize("method, path", [("get", "/api/admin/stats"), ("get", "/api/admin/reports"), ("patch", "/api/admin/reports/1/status")])
def test_admin_routes_need_an_administrator(client, user, method, path):
    body = {"json": {"status": "resolved"}} if method == "patch" else {}
    assert getattr(client, method)(path, **body).status_code == 401
    assert getattr(client, method)(path, headers=user, **body).status_code == 403


def test_admin_can_read_and_update(client, user, admin):
    report(client, user)
    assert client.get("/api/admin/stats", headers=admin).status_code == 200
    assert client.patch("/api/admin/reports/1/status", json={"status": "resolved"}, headers=admin).status_code == 200
    assert client.patch("/api/admin/reports/1/status", json={"status": "banana"}, headers=admin).status_code == 422
    assert client.patch("/api/admin/reports/99/status", json={"status": "resolved"}, headers=admin).status_code == 404


def test_forged_and_broken_tokens_are_refused(client, user):
    forged = jwt.encode({"sub": "1", "exp": 9999999999}, "some-other-key" * 3, algorithm="HS256")
    for token in [forged, "nonsense"]:
        assert client.get("/api/reports/my", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_published_or_short_secret_is_refused():
    for key in ["short", ""]:
        with pytest.raises(ValidationError):
            Settings(SECRET_KEY=key)


@pytest.mark.parametrize(
    "change",
    [{"password": "a"}, {"password": "x" * 100}, {"username": "ab"}, {"username": "<b>bold</b>"}, {"username": "admin"}, {"email": "nope"}],
)
def test_weak_registrations_are_refused(client, change):
    account = {"username": "carol", "email": "carol@example.com", "password": "long-enough-1", **change}
    assert client.post("/api/auth/register", json=account).status_code == 422


def test_email_is_not_case_sensitive(client, user):
    login = {"email": "ALICE@example.com", "password": "long-enough-1"}
    assert client.post("/api/auth/login", json=login).status_code == 200


def test_reports_need_a_login_and_hide_the_reporter(client, user):
    report(client, user)
    assert client.get("/api/reports/").status_code == 401
    listed = client.get("/api/reports/", headers=user).json()
    assert len(listed) == 1 and "user_id" not in listed[0]
    assert client.get("/api/reports/?limit=100000", headers=user).status_code == 422
    assert client.post("/api/classify/", files={"image": ("p.jpg", photo(), "image/jpeg")}).status_code == 401


@pytest.mark.parametrize("fields", [{"latitude": "999"}, {"longitude": "nan"}, {"category": "banana"}, {"description": "x" * 2000}])
def test_bad_report_fields(client, user, fields):
    assert report(client, user, **fields).status_code == 422


def test_bad_uploads(client, user):
    assert report(client, user, image=b"hello").status_code == 400
    assert report(client, user, image=photo(fmt="GIF")).status_code == 400
    assert report(client, user, image=b"0" * (9 * 1024 * 1024)).status_code == 413


def test_location_data_is_stripped_from_photos(client, user, monkeypatch):
    stored = []
    monkeypatch.setattr("app.api.routes.reports.upload_image", lambda data, folder: stored.append(data) or "u")
    exif = Image.Exif()
    exif[0x010F] = "PhoneMaker"
    report(client, user, image=photo(exif=exif.tobytes(), size=(3000, 2000)))
    saved = Image.open(io.BytesIO(stored[0]))
    assert dict(saved.getexif()) == {} and max(saved.size) == 1600


def test_same_photo_cannot_earn_twice(client, user, admin):
    assert report(client, user).status_code == 200
    assert report(client, user).status_code == 409
    assert report(client, admin).status_code == 409
    assert points(client, user) == 10


def test_unsure_reports_earn_points_only_after_acknowledgement(client, user, admin, model_says):
    model_says["confidence"] = 0.3
    assert report(client, user, category="pothole").json()["points_awarded"] == 0
    assert points(client, user) == 0
    for status in ["acknowledged", "resolved", "pending"]:
        client.patch("/api/admin/reports/1/status", json={"status": status}, headers=admin)
    assert points(client, user) == 10


def test_user_can_correct_the_category(client, user):
    body = report(client, user, category="waterlogging").json()
    assert body["category"] == "waterlogging" and body["points_awarded"] == 0


def test_other_is_never_rewarded(client, user, admin, model_says):
    model_says["category"] = "other"
    report(client, user)
    client.patch("/api/admin/reports/1/status", json={"status": "resolved"}, headers=admin)
    assert points(client, user) == 0


def test_daily_limit(client, user, monkeypatch):
    monkeypatch.setattr("app.core.config.settings.MAX_REPORTS_PER_DAY", 2)
    codes = [report(client, user, image=photo((i, 0, 0))).status_code for i in (10, 90, 170)]
    assert codes == [200, 200, 429]


def test_an_unsure_model_claims_nothing(client, user, model_says):
    model_says["confidence"] = 0.79
    refused = report(client, user)
    assert refused.status_code == 422 and "could not identify" in refused.json()["detail"]
    assert report(client, user, category="pothole").status_code == 200


def test_size_is_stored_and_checked(client, user):
    assert report(client, user, length_cm="0").status_code == 422
    body = report(client, user, length_cm="80", width_cm="45").json()
    assert (body["length_cm"], body["width_cm"]) == (80, 45)
