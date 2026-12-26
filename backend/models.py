from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Owner(Base):
    __tablename__ = "owners"

    __table_args__ = (
        CheckConstraint(
            "LENGTH(TRIM(name)) BETWEEN 1 AND 80",
            name="ck_owners_name_length",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    name: Mapped[str] = mapped_column(
        String(80),
        unique=True,
        nullable=False,
    )

    records: Mapped[list["Record"]] = relationship(
        back_populates="owner",
    )


class Record(Base):
    __tablename__ = "records"

    __table_args__ = (
        CheckConstraint(
            "LENGTH(TRIM(title)) BETWEEN 3 AND 120",
            name="ck_records_title_length",
        ),
        CheckConstraint(
            "LENGTH(description) <= 2000",
            name="ck_records_description_length",
        ),
        CheckConstraint(
            "category IN ('hardware', 'software', 'access', 'other')",
            name="ck_records_category",
        ),
        CheckConstraint(
            "status IN ('new', 'in_review', 'approved', "
            "'fulfilled', 'rejected')",
            name="ck_records_status",
        ),
        Index("ix_records_updated_at", "updated_at"),
        Index("ix_records_title", "title"),
        Index("ix_records_owner_id", "owner_id"),
        Index("ix_records_status_category", "status", "category"),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    title: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
    )

    description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="",
    )

    owner_id: Mapped[int] = mapped_column(
        ForeignKey("owners.id"),
        nullable=False,
    )

    category: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="new",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    owner: Mapped["Owner"] = relationship(
        back_populates="records",
    )