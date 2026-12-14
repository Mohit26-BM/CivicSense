"""Check an uploaded photo and store a clean copy of it."""

import hashlib
import io

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps

from app.core.config import settings

MAX_SIDE = 1600
MAX_PIXELS = 50_000_000  # a small file can unpack into an enormous picture


async def read_photo(upload: UploadFile) -> tuple[bytes, str]:
    """Return (JPEG bytes, fingerprint). Re-encoding drops EXIF data such as GPS."""
    raw = await upload.read(settings.MAX_UPLOAD_BYTES + 1)
    if len(raw) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Photo is larger than 8 MB")
    try:
        image = Image.open(io.BytesIO(raw))
        if image.format not in {"JPEG", "PNG", "WEBP"}:
            raise ValueError("unsupported format")
        if image.width * image.height > MAX_PIXELS:
            raise ValueError("too many pixels")
        image = ImageOps.exif_transpose(image).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Upload a JPG, PNG or WEBP photo")

    image.thumbnail((MAX_SIDE, MAX_SIDE))
    fingerprint = hashlib.sha256(f"{image.size}".encode() + image.tobytes()).hexdigest()
    clean = io.BytesIO()
    image.save(clean, "JPEG", quality=88)
    return clean.getvalue(), fingerprint
