from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


# --- Auth ---
class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    ward: Optional[str] = None
    city: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    points: int
    ward: Optional[str]
    city: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# --- Reports ---
class ReportCreate(BaseModel):
    description: Optional[str] = None
    latitude: float
    longitude: float
    address: Optional[str] = None


class ReportOut(BaseModel):
    id: int
    user_id: int
    category: str
    confidence: Optional[float]
    description: Optional[str]
    image_url: str
    latitude: float
    longitude: float
    address: Optional[str]
    status: str
    points_awarded: int
    created_at: datetime

    class Config:
        from_attributes = True


# --- Classification ---
class ClassifyResult(BaseModel):
    category: str
    confidence: float
    all_scores: dict[str, float]


# --- Leaderboard ---
class LeaderboardEntry(BaseModel):
    rank: int
    username: str
    points: int
    city: Optional[str]
    ward: Optional[str]
    report_count: int
