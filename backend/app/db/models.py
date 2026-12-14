from sqlalchemy import Boolean, Column, Integer, String, Float, DateTime, ForeignKey, Text, UniqueConstraint, false, select
from sqlalchemy.orm import column_property, relationship
from sqlalchemy.sql import func
from app.db.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(100), unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    points = Column(Integer, default=0)
    ward = Column(String(100), nullable=True)
    city = Column(String(100), nullable=True)
    is_admin = Column(Boolean, nullable=False, default=False, server_default=false())
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    reports = relationship("Report", back_populates="user")


class ReportConfirmation(Base):
    """Another user saying "I see this too"."""

    __tablename__ = "report_confirmations"
    __table_args__ = (UniqueConstraint("report_id", "user_id", name="uq_confirmation_once"),)

    id = Column(Integer, primary_key=True)
    report_id = Column(Integer, ForeignKey("reports.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class QuizResult(Base):
    """A lesson the user has passed."""

    __tablename__ = "quiz_results"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_quiz_once"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    lesson_id = Column(String(30), nullable=False)
    passed_at = Column(DateTime(timezone=True), server_default=func.now())


class ChallengeCompletion(Base):
    __tablename__ = "challenge_completions"
    __table_args__ = (UniqueConstraint("user_id", "challenge_id", "week", name="uq_challenge_weekly"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    challenge_id = Column(String(30), nullable=False)
    week = Column(String(10), nullable=False)  # the Monday it started


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    category = Column(String(50), nullable=False)        # model prediction
    confidence = Column(Float, nullable=True)            # model confidence score
    predicted_category = Column(String(50), nullable=True)  # kept if the user corrects it
    image_hash = Column(String(64), nullable=True, index=True)  # to refuse the same photo twice
    description = Column(Text, nullable=True)
    image_url = Column(String, nullable=False)           # Cloudinary URL
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    address = Column(String(255), nullable=True)
    status = Column(String(20), default="pending")       # pending / acknowledged / resolved
    points_awarded = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Measured with AR by the reporter, if their phone can
    length_cm = Column(Integer, nullable=True)
    width_cm = Column(Integer, nullable=True)
    # Set when an administrator shows the issue was fixed
    resolved_image_url = Column(String, nullable=True)
    resolution_note = Column(Text, nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    resolution_seen = Column(Boolean, nullable=False, default=False, server_default=false())

    confirmations = column_property(
        select(func.count(ReportConfirmation.id))
        .where(ReportConfirmation.report_id == id)
        .correlate_except(ReportConfirmation)
        .scalar_subquery()
    )

    user = relationship("User", back_populates="reports")


class UserBin(Base):
    """A bin a user added because the map did not have it."""

    __tablename__ = "user_bins"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    kind = Column(String(30), nullable=False)
    latitude = Column(Float, nullable=False, index=True)
    longitude = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class BinVote(Base):
    """One user's latest word on whether a bin is there."""

    __tablename__ = "bin_votes"
    __table_args__ = (UniqueConstraint("user_id", "bin_key", name="uq_bin_vote_once"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    bin_key = Column(String(40), nullable=False, index=True)  # "osm:123" or "user:5"
    there = Column(Boolean, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
