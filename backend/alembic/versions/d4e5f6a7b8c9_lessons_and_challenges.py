"""quiz results and weekly challenges

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
"""
from alembic import op
import sqlalchemy as sa

revision = "d4e5f6a7b8c9"
down_revision = "c3d4e5f6a7b8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "quiz_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("lesson_id", sa.String(length=30), nullable=False),
        sa.Column("passed_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "lesson_id", name="uq_quiz_once"),
    )
    op.create_index("ix_quiz_results_user_id", "quiz_results", ["user_id"])
    op.create_table(
        "challenge_completions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("challenge_id", sa.String(length=30), nullable=False),
        sa.Column("week", sa.String(length=10), nullable=False),
        sa.UniqueConstraint("user_id", "challenge_id", "week", name="uq_challenge_weekly"),
    )
    op.create_index("ix_challenge_completions_user_id", "challenge_completions", ["user_id"])


def downgrade() -> None:
    op.drop_table("challenge_completions")
    op.drop_table("quiz_results")
