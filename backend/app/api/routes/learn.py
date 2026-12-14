from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import ChallengeCompletion, QuizResult, User
from app.services.progress import (
    BADGES,
    CHALLENGES,
    LESSONS,
    PASS_MARK,
    POINTS_PER_LESSON,
    TRANSLATED,
    award_challenges,
    counts,
    week_start,
)

router = APIRouter()


class Answers(BaseModel):
    answers: List[int]


def passed_lessons(db: Session, user: User) -> set:
    return {row.lesson_id for row in db.query(QuizResult).filter_by(user_id=user.id)}


def find(lesson_id: str, lang: str = "en") -> dict:
    if lesson_id not in LESSONS:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return TRANSLATED.get(lang, LESSONS)[lesson_id]


@router.get("/progress")
def progress(lang: str = "en", db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    week, since = week_start()
    this_week, total = counts(db, user, since), counts(db, user)
    done = {row.challenge_id for row in db.query(ChallengeCompletion).filter_by(user_id=user.id, week=week)}
    passed = passed_lessons(db, user)
    return {
        "challenges": [
            {"id": key, "title": title, "target": target, "bonus": bonus,
             "done": key in done, "progress": target if key in done else min(this_week[kind], target)}
            for key, (title, target, bonus, kind) in CHALLENGES.items()
        ],
        "badges": [
            {"id": key, "title": title, "how": how, "earned": total[kind] >= target}
            for key, (title, how, kind, target) in BADGES.items()
        ],
        "lessons": [
            {"id": key, "title": lesson["title"], "summary": lesson["summary"],
             "questions": len(lesson["questions"]), "passed": key in passed}
            for key, lesson in TRANSLATED.get(lang, LESSONS).items()
        ],
    }


@router.get("/lessons/{lesson_id}")
def get_lesson(lesson_id: str, lang: str = "en", user: User = Depends(get_current_user)):
    lesson = find(lesson_id, lang)
    return {
        "id": lesson["id"],
        "title": lesson["title"],
        "points": lesson["points"],
        # Answers stay on the server until the quiz is submitted.
        "questions": [{"text": q["text"], "options": q["options"]} for q in lesson["questions"]],
    }


@router.post("/lessons/{lesson_id}/quiz")
def submit_quiz(
    lesson_id: str,
    body: Answers,
    lang: str = "en",
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    questions = find(lesson_id, lang)["questions"]
    if len(body.answers) != len(questions):
        raise HTTPException(status_code=422, detail="Answer every question")

    results = [
        {"correct": given == q["answer"], "answer": q["answer"], "why": q["why"]}
        for given, q in zip(body.answers, questions)
    ]
    score = sum(r["correct"] for r in results)
    passed = score / len(questions) >= PASS_MARK

    earned = 0
    if passed and lesson_id not in passed_lessons(db, user):
        before = user.points or 0
        db.add(QuizResult(user_id=user.id, lesson_id=lesson_id))
        user.points = before + POINTS_PER_LESSON
        award_challenges(db, user)
        earned = user.points - before
        db.commit()

    return {"score": score, "total": len(questions), "passed": passed, "points_earned": earned, "results": results}
