
import logging
from datetime import datetime, timezone
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Path, Query
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload
from starlette.exceptions import HTTPException as StarletteHTTPException

from database import get_db
from models import Owner, Record

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Tracker API", version="1.0.0")

Category = Literal["hardware", "software", "access", "other"]
Status = Literal["new", "in_review", "approved", "fulfilled", "rejected"]
SortOption = Literal[
    "created_at",
    "-created_at",
    "updated_at",
    "-updated_at",
    "title",
    "-title",
]

TRANSITIONS = {
    "new": {"in_review"},
    "in_review": {"approved", "rejected"},
    "approved": {"fulfilled"},
    "fulfilled": set(),
    "rejected": set(),
}


class RecordCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=2000)
    owner: str = Field(min_length=1, max_length=80)
    category: Category


class RecordUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    owner: str | None = Field(default=None, min_length=1, max_length=80)
    category: Category | None = None


class TransitionRequest(BaseModel):
    status: Status


class RecordResponse(BaseModel):
    id: int
    title: str
    description: str
    owner: str
    category: str
    status: str
    created_at: str
    updated_at: str


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def timestamp(value: datetime | None) -> str | None:
    if value is None:
        return None

    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)

    return value.isoformat()


def clean_text(value: str) -> str:
    return value.strip()


def get_or_create_owner(db: Session, name: str) -> Owner:
    name = clean_text(name)

    owner = db.scalar(
        select(Owner).where(Owner.name == name)
    )

    if owner is not None:
        return owner

    owner = Owner(name=name)
    db.add(owner)
    db.flush()

    return owner


def serialize_record(record: Record) -> dict:
    return {
        "id": record.id,
        "title": record.title,
        "description": record.description,
        "owner": record.owner.name,
        "category": record.category,
        "status": record.status,
        "created_at": timestamp(record.created_at),
        "updated_at": timestamp(record.updated_at),
    }


def load_record(db: Session, record_id: int) -> Record:
    record = db.scalar(
        select(Record)
        .options(joinedload(Record.owner))
        .where(Record.id == record_id)
    )

    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Record not found.",
        )

    return record


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    return JSONResponse(
        status_code=422,
        content={
            "detail": exc.errors(),
            "message": "Please check the submitted data.",
        },
    )


@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    logger.exception("Unexpected server error")

    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error."},
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/records", status_code=201)
def create_record(
    payload: RecordCreate,
    db: Session = Depends(get_db),
):
    try:
        owner = get_or_create_owner(db, payload.owner)

        record = Record(
            title=clean_text(payload.title),
            description=clean_text(payload.description),
            owner=owner,
            category=payload.category,
            status="new",
            created_at=utc_now(),
            updated_at=utc_now(),
        )

        db.add(record)
        db.commit()

        return serialize_record(load_record(db, record.id))

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="That change is no longer allowed.",
        )

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Could not create record")
        raise HTTPException(
            status_code=500,
            detail="Could not save the record.",
        )


@app.get("/records")
def list_records(
    status: Status | None = Query(default=None),
    category: Category | None = Query(default=None),
    q: str | None = Query(default=None, max_length=120),
    sort: SortOption = Query(default="-created_at"),
    limit: int = Query(default=10, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    try:
        query = (
            select(Record)
            .options(joinedload(Record.owner))
        )

        if status:
            query = query.where(Record.status == status)

        if category:
            query = query.where(Record.category == category)

        if q and q.strip():
            search = f"%{q.strip()}%"
            query = query.join(Record.owner).where(
                or_(
                    Record.title.ilike(search),
                    Record.description.ilike(search),
                    Owner.name.ilike(search),
                )
            )

        sort_columns = {
            "created_at": Record.created_at.asc(),
            "-created_at": Record.created_at.desc(),
            "updated_at": Record.updated_at.asc(),
            "-updated_at": Record.updated_at.desc(),
            "title": Record.title.asc(),
            "-title": Record.title.desc(),
        }

        query = query.order_by(sort_columns[sort])

        total_query = select(Record.id)

        if status:
            total_query = total_query.where(Record.status == status)

        if category:
            total_query = total_query.where(Record.category == category)

        if q and q.strip():
            search = f"%{q.strip()}%"
            total_query = (
                total_query
                .join(Record.owner)
                .where(
                    or_(
                        Record.title.ilike(search),
                        Record.description.ilike(search),
                        Owner.name.ilike(search),
                    )
                )
            )

        total = len(db.scalars(total_query).all())

        records = db.scalars(
            query.offset(offset).limit(limit)
        ).unique().all()

        return {
            "items": [serialize_record(record) for record in records],
            "total": total,
            "limit": limit,
            "offset": offset,
        }

    except SQLAlchemyError:
        logger.exception("Could not list records")
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve records.",
        )


@app.get("/records/{record_id}")
def get_record(
    record_id: int = Path(ge=1),
    db: Session = Depends(get_db),
):
    record = load_record(db, record_id)
    return serialize_record(record)


@app.patch("/records/{record_id}")
def update_record(
    payload: RecordUpdate,
    record_id: int = Path(ge=1),
    db: Session = Depends(get_db),
):
    try:
        record = load_record(db, record_id)
        updates = payload.model_dump(exclude_unset=True)

        if not updates:
            return serialize_record(record)

        if "title" in updates and updates["title"] is not None:
            record.title = clean_text(updates["title"])

        if "description" in updates and updates["description"] is not None:
            record.description = clean_text(updates["description"])

        if "owner" in updates and updates["owner"] is not None:
            record.owner = get_or_create_owner(db, updates["owner"])

        if "category" in updates and updates["category"] is not None:
            record.category = updates["category"]

        record.updated_at = utc_now()

        db.commit()

        return serialize_record(load_record(db, record_id))

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="That change is no longer allowed.",
        )

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Could not update record")
        raise HTTPException(
            status_code=500,
            detail="Could not save the record.",
        )


@app.post("/records/{record_id}/transition")
def transition_record(
    payload: TransitionRequest,
    record_id: int = Path(ge=1),
    db: Session = Depends(get_db),
):
    try:
        record = load_record(db, record_id)

        allowed_statuses = TRANSITIONS.get(record.status, set())

        if payload.status not in allowed_statuses:
            raise HTTPException(
                status_code=409,
                detail="That change is no longer allowed.",
            )

        record.status = payload.status
        record.updated_at = utc_now()

        db.commit()

        return serialize_record(load_record(db, record_id))

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="That change is no longer allowed.",
        )

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Could not transition record")
        raise HTTPException(
            status_code=500,
            detail="Could not save the record.",
        )
