
"""add users and record ownership

Revision ID: f350d3ee7f34
Revises: 5b235e302af1
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f350d3ee7f34"
down_revision: Union[str, Sequence[str], None] = "5b235e302af1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("username", sa.String(32), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "role IN ('requester', 'reviewer', 'admin')",
            name="ck_users_role",
        ),
        sa.CheckConstraint(
            "LENGTH(username) BETWEEN 3 AND 32",
            name="ck_users_username_length",
        ),
        sa.CheckConstraint(
            "username = LOWER(username)",
            name="ck_users_username_lowercase",
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        "ix_users_username",
        "users",
        ["username"],
        unique=True,
    )

    op.add_column(
        "records",
        sa.Column("user_id", sa.Integer(), nullable=True),
    )

    op.create_index(
        "ix_records_user_id",
        "records",
        ["user_id"],
        unique=False,
    )

    op.create_foreign_key(
        "fk_records_user_id_users",
        "records",
        "users",
        ["user_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_records_user_id_users",
        "records",
        type_="foreignkey",
    )

    op.drop_index("ix_records_user_id", table_name="records")
    op.drop_column("records", "user_id")

    op.drop_index("ix_users_username", table_name="users")
    op.drop_table("users")
