
"""align existing schema with models

Revision ID: 5b235e302af1
Revises: e6984c6294d5
Create Date: 2026-12-27
"""

from alembic import op
import sqlalchemy as sa


revision = "5b235e302af1"
down_revision = "e6984c6294d5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The previous migration already created these indexes.
    # Do not create them again.


    pass


def downgrade() -> None:
    # No schema changes were made in this migration.
    pass
