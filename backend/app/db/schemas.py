from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.core.accounts import clean_username

Status = Literal["pending", "acknowledged", "resolved"]


# --- Auth ---
class UserCreate(BaseModel):
    username: Optional[str] = None  # left empty, one is made up
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    ward: Optional[str] = Field(None, max_length=100)
    city: Optional[str] = Field(None, max_length=100)

    @field_validator("username")
    @classmethod
    def tidy_username(cls, value: Optional[str]) -> Optional[str]:
        return clean_username(value) if value and value.strip() else None


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(max_length=200)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=200)
    new_password: str = Field(min_length=8, max_length=72)


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    points: int
    ward: Optional[str]
    city: Optional[str]
    is_admin: bool
    created_at: datetime
    new_resolutions: int = 0  # your reports fixed since you last looked

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# --- Reports ---
class ReportOut(BaseModel):
    """A report as other users see it: nothing about who filed it."""

    id: int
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
    confirmations: int
    length_cm: Optional[int]
    width_cm: Optional[int]
    resolved_image_url: Optional[str]
    resolution_note: Optional[str]
    resolved_at: Optional[datetime]

    class Config:
        from_attributes = True


class NearbyReport(ReportOut):
    distance_m: int
    yours: bool
    confirmed_by_you: bool


class Position(BaseModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class StatusUpdate(BaseModel):
    status: Status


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
