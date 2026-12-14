from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.db.models import User, Report
from app.db.schemas import Status, StatusUpdate
from app.api.deps import get_current_admin
from app.services.cloudinary import upload_image
from app.services.images import read_photo
from app.services.points import award_if_due
from app.services.priority import DEPARTMENTS, OTHER_DEPARTMENT, department, priority
from app.services.progress import award_challenges

# Every route here needs a signed-in administrator.
router = APIRouter(dependencies=[Depends(get_current_admin)])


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
        db.query(func.date(Report.created_at).label("date"), func.count(Report.id).label("count"))
        .group_by(func.date(Report.created_at))
        .order_by(func.date(Report.created_at))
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


@router.get("/departments")
def departments():
    return sorted(set(DEPARTMENTS.values()) | {OTHER_DEPARTMENT})


@router.get("/reports")
def get_all_reports(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    status: Status = None,
    category: str = None,
    department_name: str = Query(None, alias="department"),
    sort: str = Query("priority", pattern="^(priority|newest)$"),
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

    rows = query.order_by(Report.created_at.desc(), Report.id.desc()).all()
    if department_name:
        rows = [r for r in rows if department(r.Report.category) == department_name]
    urgency = {r.Report.id: priority(r.Report) for r in rows}
    if sort == "priority":
        # Most urgent first; between equals the one waiting longest. Fixed reports go last.
        rows.sort(key=lambda r: (r.Report.status == "resolved", -urgency[r.Report.id]["score"], r.Report.created_at, r.Report.id))
    rows = rows[skip : skip + limit]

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
            "confirmations": r.Report.confirmations,
            "length_cm": r.Report.length_cm,
            "width_cm": r.Report.width_cm,
            "resolved_image_url": r.Report.resolved_image_url,
            "resolution_note": r.Report.resolution_note,
            "created_at": str(r.Report.created_at),
            "department": department(r.Report.category),
            "priority": urgency[r.Report.id]["level"],
            "priority_reasons": urgency[r.Report.id]["reasons"],
        }
        for r in rows
    ]


def set_status(report: Report, status: str) -> None:
    if status == "resolved":
        if report.status != "resolved":
            report.resolved_at = datetime.now(timezone.utc)
            report.resolution_seen = False
    else:
        # Reopened: the earlier "fixed" evidence no longer applies.
        report.resolved_at = report.resolved_image_url = report.resolution_note = None
    report.status = status


@router.patch("/reports/{report_id}/status")
def update_status(report_id: int, body: StatusUpdate, db: Session = Depends(get_db)):
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    set_status(report, body.status)
    if body.status != "pending":
        award_if_due(report)
        award_challenges(db, report.user)
    db.commit()
    return {"id": report_id, "status": report.status}


@router.post("/reports/{report_id}/resolve")
async def resolve_with_photo(
    report_id: int,
    image: UploadFile = File(...),
    note: Optional[str] = Form(None, max_length=500),
    db: Session = Depends(get_db),
):
    """Mark an issue fixed, with an "after" photo the reporter can see."""
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    image_bytes, _ = await read_photo(image)
    set_status(report, "resolved")
    report.resolved_image_url = upload_image(image_bytes, folder="civic_resolutions")
    report.resolution_note = note
    report.resolution_seen = False
    award_if_due(report)
    award_challenges(db, report.user)
    db.commit()
    return {"id": report_id, "status": report.status, "resolved_image_url": report.resolved_image_url}
