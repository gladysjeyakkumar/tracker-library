"""add owner name column to records

Revision ID: 5e8843dd23dc
Revises: f350d3ee7f34
Create Date: 2026-12-29 18:25:37.540161

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5e8843dd23dc'
down_revision: Union[str, Sequence[str], None] = 'f350d3ee7f34'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
