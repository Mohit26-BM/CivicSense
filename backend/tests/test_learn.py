from app.services.progress import BADGES, LESSONS
from tests.conftest import photo, report, sign_up


def right(lesson):
    return [q["answer"] for q in LESSONS[lesson]["questions"]]


def points(client, headers):
    return client.get("/api/auth/me", headers=headers).json()["points"]


def progress(client, headers):
    return client.get("/api/learn/progress", headers=headers).json()


def take(client, headers, lesson, answers):
    return client.post(f"/api/learn/lessons/{lesson}/quiz", json={"answers": answers}, headers=headers)


def earned(client, headers):
    return {b["id"] for b in progress(client, headers)["badges"] if b["earned"]}


def test_lessons_are_well_formed():
    assert set(LESSONS) == {"waste", "road", "hygiene", "traffic", "water", "emergency"}
    assert sum(len(lesson["questions"]) for lesson in LESSONS.values()) == 36
    for lesson in LESSONS.values():
        for q in lesson["questions"]:
            assert 0 <= q["answer"] < len(q["options"]) and q["why"]


def test_answers_are_not_sent_before_submitting(client, user):
    body = client.get("/api/learn/lessons/waste", headers=user).json()
    assert all(set(q) == {"text", "options"} for q in body["questions"])
    assert client.get("/api/learn/lessons/waste").status_code == 401
    assert client.get("/api/learn/lessons/nope", headers=user).status_code == 404


def test_passing_pays_once_and_includes_the_weekly_bonus(client, user):
    wrong = [(a + 1) % 3 for a in right("waste")]
    failed = take(client, user, "waste", wrong).json()
    assert not failed["passed"] and points(client, user) == 0
    assert take(client, user, "waste", [0]).status_code == 422

    first = take(client, user, "waste", right("waste")).json()
    assert first["passed"] and first["points_earned"] == 15  # 10 for the lesson, 5 challenge
    assert take(client, user, "waste", right("waste")).json()["points_earned"] == 0
    assert take(client, user, "road", right("road")).json()["points_earned"] == 10  # challenge already paid
    assert points(client, user) == 25
    assert earned(client, user) == {"learner"}


def test_all_lessons_earn_scholar(client, user):
    for lesson in LESSONS:
        take(client, user, lesson, right(lesson))
    assert {"learner", "scholar"} <= earned(client, user) <= set(BADGES)


def test_three_accepted_reports_finish_the_challenge(client, user, model_says):
    for shade in (10, 90, 170):
        report(client, user, image=photo((shade, 0, 0)))
    challenge = {c["id"]: c for c in progress(client, user)["challenges"]}["report3"]
    assert challenge["done"] and challenge["progress"] == 3
    assert points(client, user) == 45  # 3 x 10 and the 15 bonus
    assert "first_report" in earned(client, user)


def test_unaccepted_reports_do_not_count(client, user, model_says):
    model_says["confidence"] = 0.2
    for shade in (10, 90, 170):
        report(client, user, image=photo((shade, 0, 0)), category="pothole")
    challenge = {c["id"]: c for c in progress(client, user)["challenges"]}["report3"]
    assert challenge["progress"] == 0 and points(client, user) == 0


def test_confirming_and_fixes_count(client, user, admin):
    bob = sign_up(client, "bob")
    here = {"latitude": 28.61, "longitude": 77.21}
    for shade in (10, 90):
        report(client, user, image=photo((shade, 0, 0)))
    for number in (1, 2):
        client.post(f"/api/reports/{number}/confirm", json=here, headers=bob)
    assert points(client, bob) == 9  # 2 + 2 and the 5 bonus
    client.patch("/api/admin/reports/1/status", json={"status": "resolved"}, headers=admin)
    assert "fixed" in earned(client, user)
