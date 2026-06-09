from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, cast, Date
from app.db.database import get_db
from app.db.models import User, Report

router = APIRouter()


@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    total_reports = db.query(func.count(Report.id)).scalar()
    total_users = db.query(func.count(User.id)).scalar()
    resolved = db.query(func.count(Report.id)).filter(Report.status == "resolved").scalar()
    pending = db.query(func.count(Report.id)).filter(Report.status == "pending").scalar()

    by_category = (
        db.query(Report.category, func.count(Report.id).label("count"))
        .group_by(Report.category)
        .all()
    )

    by_status = (
        db.query(Report.status, func.count(Report.id).label("count"))
        .group_by(Report.status)
        .all()
    )

    daily = (
        db.query(cast(Report.created_at, Date).label("date"), func.count(Report.id).label("count"))
        .group_by(cast(Report.created_at, Date))
        .order_by(cast(Report.created_at, Date))
        .all()
    )

    avg_confidence = db.query(func.avg(Report.confidence)).scalar()

    return {
        "totals": {
            "reports": total_reports,
            "users": total_users,
            "resolved": resolved,
            "pending": pending,
            "avg_confidence": round(avg_confidence or 0, 3),
        },
        "by_category": [{"category": r.category, "count": r.count} for r in by_category],
        "by_status": [{"status": r.status, "count": r.count} for r in by_status],
        "daily": [{"date": str(r.date), "count": r.count} for r in daily],
    }


@router.get("/reports")
def get_all_reports(
    skip: int = 0,
    limit: int = 100,
    status: str = None,
    category: str = None,
    db: Session = Depends(get_db),
):
    query = (
        db.query(Report, User.username, User.city)
        .join(User, Report.user_id == User.id)
    )
    if status:
        query = query.filter(Report.status == status)
    if category:
        query = query.filter(Report.category == category)

    rows = query.order_by(Report.created_at.desc()).offset(skip).limit(limit).all()

    return [
        {
            "id": r.Report.id,
            "username": r.username,
            "city": r.city,
            "category": r.Report.category,
            "confidence": r.Report.confidence,
            "status": r.Report.status,
            "description": r.Report.description,
            "image_url": r.Report.image_url,
            "latitude": r.Report.latitude,
            "longitude": r.Report.longitude,
            "points_awarded": r.Report.points_awarded,
            "created_at": str(r.Report.created_at),
        }
        for r in rows
    ]


@router.patch("/reports/{report_id}/status")
def update_status(report_id: int, body: dict, db: Session = Depends(get_db)):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        return {"error": "not found"}
    report.status = body.get("status", report.status)
    db.commit()
    return {"id": report_id, "status": report.status}
