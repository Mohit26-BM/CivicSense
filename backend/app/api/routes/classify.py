from fastapi import APIRouter, UploadFile, File
from app.db.schemas import ClassifyResult
from app.ml.classifier import classifier

router = APIRouter()


@router.post("/", response_model=ClassifyResult)
async def classify_image(image: UploadFile = File(...)):
    """
    Accepts an image and returns the predicted civic issue category.
    Used by the frontend before submitting a full report (preview classification).
    """
    image_bytes = await image.read()
    result = classifier.predict(image_bytes)
    return result
