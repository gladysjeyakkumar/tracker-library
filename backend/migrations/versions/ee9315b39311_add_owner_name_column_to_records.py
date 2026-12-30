"""add owner name column to records

Revision ID: ee9315b39311
Revises: 5e8843dd23dc
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "ee9315b39311"
down_revision: Union[str, Sequence[str], None] = "5e8843dd23dc"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "records",
        sa.Column("owner", sa.String(length=80), nullable=True),
    )

    op.execute(
        """
        UPDATE records
        SET owner = owners.name
        FROM owners
        WHERE records.owner_id = owners.id
        """
    )

    op.alter_column(
        "records",
        "owner",
        existing_type=sa.String(length=80),
        nullable=False,
    )


def downgrade() -> None:
    op.drop_column("records", "owner")