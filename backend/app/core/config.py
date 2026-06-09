from pydantic_settings import BaseSettings
from typing import List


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

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
