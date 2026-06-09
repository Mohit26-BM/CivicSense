from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
from sqlalchemy.orm import Session
from typing import Optional, List
from app.db.database import get_db
from app.db.models import User, Report
from app.db.schemas import ReportOut
from app.api.deps import get_current_user
from app.ml.classifier import classifier
from app.services.cloudinary import upload_image

router = APIRouter()

POINTS_PER_REPORT = 10


@router.post("/", response_model=ReportOut)
async def create_report(
    image: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    description: Optional[str] = Form(None),
    address: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    image_bytes = await image.read()

    # Run ML classification
    result = classifier.predict(image_bytes)

    # Upload to Cloudinary
    image_url = upload_image(image_bytes, folder="civic_reports")

    report = Report(
        user_id=current_user.id,
        category=result["category"],
        confidence=result["confidence"],
        description=description,
        image_url=image_url,
        latitude=latitude,
        longitude=longitude,
        address=address,
        points_awarded=POINTS_PER_REPORT,
    )
    db.add(report)

    current_user.points += POINTS_PER_REPORT
    db.commit()
    db.refresh(report)
    return report


@router.get("/", response_model=List[ReportOut])
def get_reports(
    skip: int = 0,
    limit: int = 50,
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
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report
