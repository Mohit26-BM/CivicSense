"""size of the reported problem

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
"""
from alembic import op
import sqlalchemy as sa

revision = "e5f6a7b8c9d0"
down_revision = "d4e5f6a7b8c9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("reports", sa.Column("length_cm", sa.Integer(), nullable=True))
    op.add_column("reports", sa.Column("width_cm", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("reports", "width_cm")
    op.drop_column("reports", "length_cm")
