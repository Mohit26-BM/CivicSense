import cloudinary
import cloudinary.uploader
import io
from app.core.config import settings

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
)


def upload_image(image_bytes: bytes, folder: str = "civic_reports") -> str:
    result = cloudinary.uploader.upload(
        io.BytesIO(image_bytes),
        folder=folder,
        resource_type="image",
    )
    return result["secure_url"]
