from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.database import get_db
from app.db.models import User, Report
from app.db.schemas import ReportOut
from app.ml.classifier import classifier
from app.services.cloudinary import upload_image
from app.services.images import read_photo
from app.services.points import award_if_due

# Reports carry exact locations, so every route needs a signed-in user.
router = APIRouter(dependencies=[Depends(get_current_user)])


@router.post("/", response_model=ReportOut)
async def create_report(
    image: UploadFile = File(...),
    latitude: float = Form(..., ge=-90, le=90, allow_inf_nan=False),
    longitude: float = Form(..., ge=-180, le=180, allow_inf_nan=False),
    category: Optional[str] = Form(None),
    description: Optional[str] = Form(None, max_length=1000),
    address: Optional[str] = Form(None, max_length=255),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if category and category not in settings.MODEL_CLASSES:
        raise HTTPException(status_code=422, detail="Unknown category")

    since = datetime.now(timezone.utc) - timedelta(days=1)
    recent = db.query(Report).filter(Report.user_id == current_user.id, Report.created_at >= since)
    if recent.count() >= settings.MAX_REPORTS_PER_DAY:
        raise HTTPException(status_code=429, detail="Daily report limit reached. Try again tomorrow.")

    image_bytes, fingerprint = await read_photo(image)
    if db.query(Report.id).filter(Report.image_hash == fingerprint).first():
        raise HTTPException(status_code=409, detail="This photo has already been reported")

    result = classifier.predict(image_bytes)
    chosen = category or result["category"]

    report = Report(
        user_id=current_user.id,
        category=chosen,
        predicted_category=result["category"],
        confidence=result["confidence"],
        description=description,
        image_url=upload_image(image_bytes, folder="civic_reports"),
        image_hash=fingerprint,
        latitude=latitude,
        longitude=longitude,
        address=address,
        points_awarded=0,
    )
    report.user = current_user
    db.add(report)

    # Points at once only when the model is sure and the user agrees with it.
    if chosen == result["category"] and result["confidence"] >= settings.CONFIDENT:
        award_if_due(report)

    db.commit()
    db.refresh(report)
    return report


@router.get("/", response_model=List[ReportOut])
def get_reports(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    category: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Report)
    if category:
        query = query.filter(Report.category == category)
    return query.order_by(Report.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/my", response_model=List[ReportOut])
def get_my_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Report)
        .filter(Report.user_id == current_user.id)
        .order_by(Report.created_at.desc())
        .all()
    )


@router.get("/{report_id}", response_model=ReportOut)
def get_report(report_id: int, db: Session = Depends(get_db)):
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report
