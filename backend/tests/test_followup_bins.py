import pytest

from app.services import bins
from app.services.progress import LESSONS, TRANSLATED
from tests.conftest import sign_up

HERE = {"latitude": 28.6315, "longitude": 77.2167}
MAP_BIN = {"bin_latitude": 28.6316, "bin_longitude": 77.2167}


@pytest.fixture(autouse=True)
def empty_map(monkeypatch):
    bins._cache.clear()
    monkeypatch.setattr(bins, "fetch", lambda q: {"elements": [{"id": 7, "lat": 28.6316, "lon": 77.2167, "tags": {"amenity": "waste_basket"}}]})


def listed(client, headers):
    return client.get("/api/places/bins", params=HERE, headers=headers).json()["bins"]


def add(client, headers, lat=28.6320, **kind):
    return client.post("/api/places/bins", json={"latitude": lat, "longitude": 77.2167, "kind": "recycling", **kind}, headers=headers)


def vote(client, headers, key, there, where=HERE):
    return client.post(f"/api/places/bins/{key}/vote", json={**where, **MAP_BIN, "there": there}, headers=headers)


def test_a_user_can_add_a_bin(client, user):
    key = add(client, user).json()["key"]
    mine = [b for b in listed(client, user) if b["key"] == key][0]
    assert mine["source"] == "user" and mine["yours"] and mine["kind"] == "Recycling point"
    assert add(client, user, lat=28.63201).status_code == 409             # the same spot
    assert add(client, user, lat=28.65, kind="bench").status_code == 422
    for i in range(4):
        assert add(client, user, lat=28.64 + i / 1000).status_code == 201
    assert add(client, user, lat=28.66).status_code == 429                # five a day


def test_votes_count_once_each_and_can_change(client, user):
    other = sign_up(client, "ravi")
    assert vote(client, user, "osm:7", True).status_code == 200
    assert vote(client, user, "osm:7", True).status_code == 200
    seen = listed(client, user)[0]
    assert (seen["yes"], seen["no"], seen["your_vote"]) == (1, 0, True)
    vote(client, user, "osm:7", False)
    assert (listed(client, user)[0]["no"], listed(client, other)[0]["your_vote"]) == (1, None)
    assert [b["key"] for b in listed(client, user)] == ["osm:7"]          # one "gone" is not enough
    vote(client, other, "osm:7", False)
    assert listed(client, user) == []                                     # two are


def test_you_must_be_at_the_bin(client, user):
    far = {"latitude": 28.70, "longitude": 77.2167}
    assert vote(client, user, "osm:7", False, where=far).status_code == 400
    assert vote(client, user, "osm:x", False).status_code == 404
    assert vote(client, user, "user:999", False).status_code == 404
    assert client.post("/api/places/bins", json={**HERE, "kind": "recycling"}).status_code == 401


def test_taking_back_your_own_bin_removes_it(client, user):
    key = add(client, user).json()["key"]
    assert vote(client, user, key, False).json() == {"removed": True}
    assert key not in [b["key"] for b in listed(client, user)]


def test_hindi_lessons_match_the_english_ones(client, user):
    assert TRANSLATED["hi"].keys() == LESSONS.keys()
    for key, lesson in LESSONS.items():
        other = TRANSLATED["hi"][key]
        assert len(other["points"]) == len(lesson["points"])
        assert [(q["answer"], len(q["options"])) for q in other["questions"]] == [(q["answer"], len(q["options"])) for q in lesson["questions"]]
    hindi = client.get("/api/learn/lessons/water?lang=hi", headers=user).json()
    assert hindi["title"] == "पानी बचाना"
    assert client.get("/api/learn/lessons/water?lang=xx", headers=user).json()["title"] == "Saving water"
