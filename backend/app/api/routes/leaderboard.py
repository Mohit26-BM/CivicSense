from fastapi import APIRouter, Depends, Query
from app.api.deps import get_current_user
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from app.db.database import get_db
from app.db.models import User, Report
from app.db.schemas import LeaderboardEntry

router = APIRouter()


@router.get("/", response_model=List[LeaderboardEntry], dependencies=[Depends(get_current_user)])
def get_leaderboard(
    city: Optional[str] = Query(None),
    ward: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(
        User.username,
        User.points,
        User.city,
        User.ward,
        func.count(Report.id).label("report_count"),
    ).outerjoin(Report, Report.user_id == User.id)

    if city:
        query = query.filter(User.city == city)
    if ward:
        query = query.filter(User.ward == ward)

    results = (
        query.group_by(User.id)
        .order_by(User.points.desc())
        .limit(limit)
        .all()
    )

    return [
        LeaderboardEntry(
            rank=idx + 1,
            username=row.username,
            points=row.points,
            city=row.city,
            ward=row.ward,
            report_count=row.report_count,
        )
        for idx, row in enumerate(results)
    ]
