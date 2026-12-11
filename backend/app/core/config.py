import hashlib
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings

# SHA-256 of an example key that was once published in this repository.
LEAKED_KEY_HASH = "0404db2879d136750eecbfa780b97e12c37a0cd0082ed029b0fc24d2edc94261"


class Settings(BaseSettings):
    # App
    APP_NAME: str = "CivicSense"
    DEBUG: bool = False

    # Database
    DATABASE_URL: str

    # Cloudinary
    CLOUDINARY_CLOUD_NAME: str
    CLOUDINARY_API_KEY: str
    CLOUDINARY_API_SECRET: str

    # JWT Auth
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # CORS
    ALLOWED_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    # ML Model
    MODEL_PATH: str = "app/ml/model_weights/efficientnet_civic.pt"
    MODEL_CLASSES: List[str] = [
        "pothole",
        "waste_dumping",
        "broken_infrastructure",
        "waterlogging",
        "road_infrastructure",
        "other",
    ]

    # Reports
    MAX_UPLOAD_BYTES: int = 8 * 1024 * 1024
    MAX_REPORTS_PER_DAY: int = 20
    # Confirmations: offered within NEARBY_M, accepted within CONFIRM_M
    NEARBY_M: int = 50
    CONFIRM_M: int = 100
    MAX_CONFIRMATIONS_PER_DAY: int = 20
    # Below this the app does not claim to know what the photo shows: the user
    # names the issue, and points wait until an admin acknowledges it.
    CONFIDENT: float = 0.8

    @field_validator("SECRET_KEY")
    @classmethod
    def secret_must_be_private(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")
        if hashlib.sha256(value.encode()).hexdigest() == LEAKED_KEY_HASH:
            raise ValueError(
                "SECRET_KEY is the published example. Generate a new one: "
                'python -c "import secrets; print(secrets.token_hex(32))"'
            )
        return value

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
