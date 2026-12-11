from fastapi import APIRouter, Depends, UploadFile, File
from app.db.schemas import ClassifyResult
from app.ml.classifier import classifier
from app.api.deps import get_current_user
from app.services.images import read_photo

router = APIRouter()


@router.post("/", response_model=ClassifyResult, dependencies=[Depends(get_current_user)])
async def classify_image(image: UploadFile = File(...)):
    """
    Accepts an image and returns the predicted civic issue category.
    Used by the frontend before submitting a full report (preview classification).
    """
    image_bytes, _ = await read_photo(image)
    result = classifier.predict(image_bytes)
    return result
