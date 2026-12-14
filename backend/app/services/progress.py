"""Lessons, weekly challenges and badges."""

import json
from datetime import datetime, time, timedelta, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from app.db.models import ChallengeCompletion, QuizResult, Report, ReportConfirmation, User

def load_lessons(name: str) -> dict:
    path = Path(__file__).parent.parent / "content" / name
    return {lesson["id"]: lesson for lesson in json.loads(path.read_text(encoding="utf-8"))}


LESSONS = load_lessons("lessons.json")
# The same lessons in Hindi: same ids, questions and answers.
TRANSLATED = {"hi": load_lessons("lessons_hi.json")}
PASS_MARK = 0.7
POINTS_PER_LESSON = 10

IST = timedelta(hours=5, minutes=30)

# id: (title, how many are needed, bonus points, what is counted)
CHALLENGES = {
    "report3": ("Report 3 issues", 3, 15, "reports"),
    "confirm2": ("Confirm 2 reports", 2, 5, "confirmations"),
    "learn1": ("Pass a new lesson", 1, 5, "lessons"),
}

# id: (title, how to earn it, what is counted, how many)
BADGES = {
    "first_report": ("First report", "Have 1 report accepted", "reports", 1),
    "reporter": ("Reporter", "Have 5 reports accepted", "reports", 5),
    "watchful": ("Watchful", "Confirm 3 reports", "confirmations", 3),
    "fixed": ("Made a difference", "See 1 of your reports fixed", "fixed", 1),
    "learner": ("Learner", "Pass 1 lesson", "lessons", 1),
    "scholar": ("Scholar", "Pass every lesson", "lessons", len(LESSONS)),
}


def week_start() -> tuple[str, datetime]:
    """This week's Monday in India, and the same instant in UTC."""
    today = (datetime.now(timezone.utc) + IST).date()
    monday = today - timedelta(days=today.weekday())
    return monday.isoformat(), datetime.combine(monday, time.min, tzinfo=timezone.utc) - IST


def counts(db: Session, user: User, since: datetime | None = None) -> dict:
    # Only reports that earned points count, so junk uploads do not.
    queries = {
        "reports": (db.query(Report).filter(Report.user_id == user.id, Report.points_awarded > 0), Report.created_at),
        "confirmations": (db.query(ReportConfirmation).filter(ReportConfirmation.user_id == user.id), ReportConfirmation.created_at),
        "lessons": (db.query(QuizResult).filter(QuizResult.user_id == user.id), QuizResult.passed_at),
        "fixed": (db.query(Report).filter(Report.user_id == user.id, Report.status == "resolved"), Report.resolved_at),
    }
    return {
        name: (query.filter(column >= since) if since else query).count()
        for name, (query, column) in queries.items()
    }


def award_challenges(db: Session, user: User) -> None:
    """Call after anything that could finish a challenge. Pays each once a week."""
    db.flush()
    week, since = week_start()
    done = {
        row.challenge_id
        for row in db.query(ChallengeCompletion).filter_by(user_id=user.id, week=week)
    }
    this_week = counts(db, user, since)
    for key, (_, target, bonus, kind) in CHALLENGES.items():
        if key not in done and this_week[kind] >= target:
            db.add(ChallengeCompletion(user_id=user.id, challenge_id=key, week=week))
            user.points = (user.points or 0) + bonus
