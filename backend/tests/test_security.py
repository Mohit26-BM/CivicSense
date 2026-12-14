import pytest

from app.core.accounts import clean_username, password_problem, suggest_username
from tests.conftest import sign_up

ACCOUNT = {"email": "meera@example.com", "password": "rainy-Morning-42"}


def register(client, **fields):
    return client.post("/api/auth/register", json={**ACCOUNT, **fields})


def login(client, password=ACCOUNT["password"], email=ACCOUNT["email"]):
    return client.post("/api/auth/login", json={"email": email, "password": password})


@pytest.mark.parametrize("password", ["short1", "onlyletters", "12345678901", "password123", "Qwerty@2026", "aaaaaaa1", "meera2026xy"])
def test_weak_passwords_are_refused(password):
    assert password_problem(password, "Meera K", "meera@example.com")


def test_a_good_password_passes():
    assert password_problem("rainy-Morning-42", "Meera K", "meera@example.com") is None


@pytest.mark.parametrize("name", ["Meera K", "  ravi   kumar ", "मोहित बाली", "asha_2", "j.doe"])
def test_usernames_can_be_natural(name):
    assert clean_username(name) == " ".join(name.split())


@pytest.mark.parametrize("name", ["ab", "x" * 31, "<b>hi</b>", "_hidden", "Admin", "sudhaar 1", "a‮b"])
def test_bad_usernames_are_refused(name):
    with pytest.raises(ValueError):
        clean_username(name)


def test_suggestions_are_valid():
    assert all(clean_username(suggest_username()) for _ in range(50))


def test_a_name_is_made_up_when_left_empty(client):
    made = register(client, username="  ").json()
    assert made["username"].count("-") == 2


def test_names_are_unique_whatever_the_capitals(client):
    assert register(client, username="Meera K").status_code == 201
    again = register(client, username="meera k", email="other@example.com")
    assert again.status_code == 400 and "taken" in again.json()["detail"]


def test_weak_password_is_refused_by_the_server(client):
    response = register(client, password="password123")
    assert response.status_code == 422 and "common" in response.json()["detail"]


def test_wrong_passwords_are_slowed_down(client):
    register(client)
    assert [login(client, "nope-nope-1").status_code for _ in range(5)] == [401] * 5
    blocked = login(client)                                   # even the right one now waits
    assert blocked.status_code == 429 and int(blocked.headers["Retry-After"]) > 0
    assert login(client, "x", "someone@example.com").status_code == 401   # others are not affected


def test_changing_the_password_signs_other_devices_out(client):
    old = sign_up(client, "asha")
    change = {"current_password": "long-enough-1", "new_password": "rainy-Morning-42"}
    assert client.post("/api/auth/password", json={**change, "current_password": "no"}, headers=old).status_code == 400
    assert client.post("/api/auth/password", json={**change, "new_password": "password123"}, headers=old).status_code == 422
    token = client.post("/api/auth/password", json=change, headers=old).json()["access_token"]
    assert client.get("/api/auth/me", headers=old).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    assert login(client, "long-enough-1", "asha@example.com").status_code == 401


def test_headers_and_private_pages(client, user):
    response = client.get("/api/auth/me", headers=user)
    assert response.headers["X-Content-Type-Options"] == "nosniff" and response.headers["Cache-Control"] == "no-store"
    assert client.get("/api/leaderboard/").status_code == 401
    assert client.get("/api/leaderboard/", headers=user).status_code == 200
    assert client.get("/docs").status_code == 404
