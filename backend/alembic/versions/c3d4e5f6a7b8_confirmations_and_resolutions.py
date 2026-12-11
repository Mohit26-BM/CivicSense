"""confirmations and proof of resolution

Revision ID: c3d4e5f6a7b8
Revises: b7c1e2f4a9d0
"""
from alembic import op
import sqlalchemy as sa

revision = "c3d4e5f6a7b8"
down_revision = "b7c1e2f4a9d0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "report_confirmations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("report_id", sa.Integer(), sa.ForeignKey("reports.id"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("report_id", "user_id", name="uq_confirmation_once"),
    )
    op.create_index("ix_report_confirmations_report_id", "report_confirmations", ["report_id"])
    op.create_index("ix_report_confirmations_user_id", "report_confirmations", ["user_id"])
    op.add_column("reports", sa.Column("resolved_image_url", sa.String(), nullable=True))
    op.add_column("reports", sa.Column("resolution_note", sa.Text(), nullable=True))
    op.add_column("reports", sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("reports", sa.Column("resolution_seen", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    for column in ["resolution_seen", "resolved_at", "resolution_note", "resolved_image_url"]:
        op.drop_column("reports", column)
    op.drop_table("report_confirmations")
