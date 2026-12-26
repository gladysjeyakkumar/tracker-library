
"""align existing schema with models

Revision ID: 5b235e302af1
Revises: e6984c6294d5
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "5b235e302af1"
down_revision: Union[str, Sequence[str], None] = "e6984c6294d5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Preserve existing owner names in the owners table.
    # Existing owner_id values have already been verified.

    # Make description compatible with the model.
    op.alter_column(
        "records",
        "description",
        existing_type=sa.VARCHAR(length=2000),
        type_=sa.Text(),
        nullable=False,
    )

    # Required fields: NULL audit confirmed zero.
    op.alter_column(
        "records",
        "owner_id",
        existing_type=sa.Integer(),
        nullable=False,
    )

    op.alter_column(
        "records",
        "status",
        existing_type=sa.VARCHAR(length=20),
        nullable=False,
        existing_server_default=sa.text("'new'::character varying"),
    )

    # Preserve the original timestamp values as India local time.
    op.execute(
        """
        ALTER TABLE records
        ALTER COLUMN created_at
        TYPE TIMESTAMP WITH TIME ZONE
        USING created_at AT TIME ZONE 'Asia/Kolkata'
        """
    )

    op.execute(
        """
        ALTER TABLE records
        ALTER COLUMN updated_at
        TYPE TIMESTAMP WITH TIME ZONE
        USING updated_at AT TIME ZONE 'Asia/Kolkata'
        """
    )

    op.alter_column(
        "records",
        "created_at",
        nullable=False,
        existing_server_default=sa.text("CURRENT_TIMESTAMP"),
    )

    op.alter_column(
        "records",
        "updated_at",
        nullable=False,
        existing_server_default=sa.text("CURRENT_TIMESTAMP"),
    )

    # Retain existing indexes and add missing model indexes.
    op.create_index(
        "ix_records_owner_id",
        "records",
        ["owner_id"],
        unique=False,
    )

    op.create_index(
        "ix_records_status_category",
        "records",
        ["status", "category"],
        unique=False,
    )

    op.create_index(
        "ix_records_title",
        "records",
        ["title"],
        unique=False,
    )

    op.create_index(
        "ix_records_updated_at",
        "records",
        ["updated_at"],
        unique=False,
    )


def downgrade() -> None:
    # Restore the previous timestamp representation.
    op.alter_column(
        "records",
        "updated_at",
        type_=sa.TIMESTAMP(timezone=False),
        existing_type=sa.DateTime(timezone=True),
        nullable=True,
        postgresql_using="updated_at AT TIME ZONE 'Asia/Kolkata'",
    )

    op.alter_column(
        "records",
        "created_at",
        type_=sa.TIMESTAMP(timezone=False),
        existing_type=sa.DateTime(timezone=True),
        nullable=True,
        postgresql_using="created_at AT TIME ZONE 'Asia/Kolkata'",
    )

    op.alter_column(
        "records",
        "status",
        existing_type=sa.VARCHAR(length=20),
        nullable=True,
    )

    op.alter_column(
        "records",
        "owner_id",
        existing_type=sa.Integer(),
        nullable=True,
    )

    op.alter_column(
        "records",
        "description",
        existing_type=sa.Text(),
        type_=sa.VARCHAR(length=2000),
        nullable=True,
    )

    op.drop_index("ix_records_updated_at", table_name="records")
    op.drop_index("ix_records_title", table_name="records")
    op.drop_index("ix_records_status_category", table_name="records")
    op.drop_index("ix_records_owner_id", table_name="records")
