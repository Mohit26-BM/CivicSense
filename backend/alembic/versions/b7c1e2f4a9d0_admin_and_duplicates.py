"""admin role, corrected categories and duplicate photos

Revision ID: b7c1e2f4a9d0
Revises: 84cad4a5be7d
"""
from alembic import op
import sqlalchemy as sa

revision = "b7c1e2f4a9d0"
down_revision = "84cad4a5be7d"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("is_admin", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("reports", sa.Column("predicted_category", sa.String(length=50), nullable=True))
    op.add_column("reports", sa.Column("image_hash", sa.String(length=64), nullable=True))
    op.create_index("ix_reports_image_hash", "reports", ["image_hash"])


def downgrade() -> None:
    op.drop_index("ix_reports_image_hash", table_name="reports")
    op.drop_column("reports", "image_hash")
    op.drop_column("reports", "predicted_category")
    op.drop_column("users", "is_admin")
