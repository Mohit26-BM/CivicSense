from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.db.database import get_db
from app.db.models import User, Report, ReportConfirmation
from app.db.schemas import NearbyReport, Position, ReportOut
from app.ml.classifier import classifier
from app.services.cloudinary import upload_image
from app.services.images import read_photo
from app.services.geo import distance_m
from app.services.points import POINTS_PER_CONFIRMATION, award_if_due
from app.services.progress import award_challenges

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
    length_cm: Optional[int] = Form(None, ge=1, le=10_000),
    width_cm: Optional[int] = Form(None, ge=1, le=10_000),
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
    sure = result["confidence"] >= settings.CONFIDENT
    if not sure and not category:
        raise HTTPException(status_code=422, detail="We could not identify this. Choose what it shows.")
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
        length_cm=length_cm,
        width_cm=width_cm,
        points_awarded=0,
    )
    report.user = current_user
    db.add(report)

    # Points at once only when the model is sure and the user agrees with it.
    if sure and chosen == result["category"]:
        award_if_due(report)
        award_challenges(db, current_user)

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


@router.get("/nearby", response_model=List[NearbyReport])
def get_nearby(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    category: Optional[str] = None,
    radius: int = Query(settings.NEARBY_M, ge=10, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Open reports close to a spot, nearest first."""
    # A rough box first, then the exact distance. A degree is at least 90 km
    # anywhere in India.
    box = radius / 90_000
    query = db.query(Report).filter(
        Report.status != "resolved",
        Report.latitude.between(latitude - box, latitude + box),
        Report.longitude.between(longitude - box, longitude + box),
    )
    if category:
        query = query.filter(Report.category == category)

    mine = {
        row.report_id
        for row in db.query(ReportConfirmation).filter(ReportConfirmation.user_id == current_user.id)
    }
    found = []
    for report in query.all():
        distance = distance_m(latitude, longitude, report.latitude, report.longitude)
        if distance <= radius:
            found.append(
                NearbyReport(
                    **ReportOut.model_validate(report).model_dump(),
                    distance_m=round(distance),
                    yours=report.user_id == current_user.id,
                    confirmed_by_you=report.id in mine,
                )
            )
    return sorted(found, key=lambda item: item.distance_m)[:20]


@router.post("/my/seen", status_code=204)
def mark_resolutions_seen(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(Report).filter(Report.user_id == current_user.id, Report.status == "resolved").update(
        {Report.resolution_seen: True}
    )
    db.commit()


@router.post("/{report_id}/confirm", response_model=ReportOut)
def confirm_report(
    report_id: int,
    position: Position,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You filed this report")
    if report.status == "resolved":
        raise HTTPException(status_code=400, detail="This issue is already marked as fixed")
    away = distance_m(position.latitude, position.longitude, report.latitude, report.longitude)
    if away > settings.CONFIRM_M:
        raise HTTPException(status_code=400, detail="You need to be at the spot to confirm it")

    mine = db.query(ReportConfirmation).filter(ReportConfirmation.user_id == current_user.id)
    if mine.filter(ReportConfirmation.report_id == report_id).first():
        raise HTTPException(status_code=409, detail="You have already confirmed this")
    since = datetime.now(timezone.utc) - timedelta(days=1)
    if mine.filter(ReportConfirmation.created_at >= since).count() >= settings.MAX_CONFIRMATIONS_PER_DAY:
        raise HTTPException(status_code=429, detail="Daily confirmation limit reached")

    db.add(ReportConfirmation(report_id=report_id, user_id=current_user.id))
    current_user.points = (current_user.points or 0) + POINTS_PER_CONFIRMATION
    award_challenges(db, current_user)
    db.commit()
    db.refresh(report)
    return report


@router.get("/{report_id}", response_model=ReportOut)
def get_report(report_id: int, db: Session = Depends(get_db)):
    report = db.get(Report, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report
