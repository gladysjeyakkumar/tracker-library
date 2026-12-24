
import logging
from datetime import datetime, timezone
from threading import Lock
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request, Path
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException as StarletteHTTPException


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Tracker API",
    version="1.0.0",
    description="REST API for managing Tracker records.",
)

Category = Literal["hardware", "software", "access", "other"]

Status = Literal[
    "new",
    "in_review",
    "approved",
    "fulfilled",
    "rejected",
]

SortOption = Literal[
    "updated-desc",
    "updated-asc",
    "title-asc",
    "title-desc",
    "owner-asc",
    "owner-desc",
]


# -----------------------------
# RESPONSE MODELS
# -----------------------------

class ErrorDetail(BaseModel):
    code: str
    message: str
    details: dict[str, list[str]]


class ErrorResponse(BaseModel):
    error: ErrorDetail


class HealthResponse(BaseModel):
    status: str


class RecordCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=2000)
    owner: str = Field(min_length=1, max_length=80)
    category: Category


class RecordUpdate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )

    title: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    owner: str | None = Field(default=None, min_length=1, max_length=80)
    category: Category | None = None


class TransitionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Status


class Record(BaseModel):
    id: int
    title: str
    description: str
    owner: str
    category: Category
    status: Status
    created_at: str
    updated_at: str


class RecordListResponse(BaseModel):
    items: list[Record]
    total: int
    limit: int
    offset: int


# -----------------------------
# IN-MEMORY STORAGE
# -----------------------------

records: dict[int, Record] = {}
next_id = 1

records_lock = Lock()


def current_timestamp() -> str:
    return (
        datetime.now(timezone.utc)
        .isoformat()
        .replace("+00:00", "Z")
    )


# -----------------------------
# ERROR HANDLING
# -----------------------------

def error_response(
    code: str,
    message: str,
    details: dict[str, list[str]] | None = None,
    status_code: int = 400,
) -> JSONResponse:

    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "details": details or {},
            }
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:

    errors = exc.errors()

    if any(error["type"] == "json_invalid" for error in errors):
        return error_response(
            "invalid_json",
            "Request body contains invalid JSON.",
            {},
            400,
        )

    details: dict[str, list[str]] = {}

    for error in errors:
        location = error.get("loc", ())
        field = str(location[-1]) if location else "request"

        details.setdefault(field, []).append(error["msg"])

    return error_response(
        "validation_error",
        "Request validation failed.",
        details,
        422,
    )


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(
    request: Request,
    exc: StarletteHTTPException,
) -> JSONResponse:

    if exc.status_code == 404:
        return error_response(
            "not_found",
            "Resource not found.",
            {},
            404,
        )

    if exc.status_code == 405:
        return error_response(
            "method_not_allowed",
            "Method not allowed.",
            {},
            405,
        )

    if exc.status_code == 409:
        return error_response(
            "illegal_transition",
            "That change is not allowed.",
            {},
            409,
        )

    if exc.status_code == 422:
        return error_response(
            "validation_error",
            "Request validation failed.",
            {"request": ["Invalid request value."]},
            422,
        )

    return error_response(
        "http_error",
        "Request failed.",
        {},
        exc.status_code,
    )


@app.exception_handler(Exception)
async def unexpected_error_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:

    logger.exception("Unexpected API error")

    return error_response(
        "internal_error",
        "An unexpected error occurred.",
        {},
        500,
    )


# -----------------------------
# HEALTH CHECK
# -----------------------------

@app.get(
    "/health",
    response_model=HealthResponse,
)
def health() -> HealthResponse:
    
    return HealthResponse(status="ok")
# -----------------------------
# CREATE RECORD
# -----------------------------

@app.post(
    "/records",
    response_model=Record,
    status_code=201,
    responses={
        400: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
def create_record(payload: RecordCreate) -> Record:

    global next_id

    now = current_timestamp()

    with records_lock:
        record = Record(
            id=next_id,
            title=payload.title,
            description=payload.description,
            owner=payload.owner,
            category=payload.category,
            status="new",
            created_at=now,
            updated_at=now,
        )

        records[next_id] = record
        next_id += 1

    return record


# -----------------------------
# LIST RECORDS
# -----------------------------

@app.get(
    "/records",
    response_model=RecordListResponse,
    responses={
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
def get_records(
    status: Status | None = None,
    category: Category | None = None,
    q: str = "",
    sort: SortOption = "updated-desc",
    limit: int = Query(default=10, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> RecordListResponse:

    with records_lock:
        items = list(records.values())

    if status:
        items = [r for r in items if r.status == status]

    if category:
        items = [r for r in items if r.category == category]

    if q.strip():
        query = q.strip().casefold()
        items = [
            r for r in items
            if query in r.title.casefold()
            or query in r.description.casefold()
            or query in r.owner.casefold()
        ]

    if sort == "updated-desc":
        items.sort(
            key=lambda r: (r.updated_at, r.id),
            reverse=True,
        )

    elif sort == "updated-asc":
        items.sort(key=lambda r: (r.updated_at, r.id))

    elif sort == "title-asc":
        items.sort(key=lambda r: (r.title.casefold(), r.id))

    elif sort == "title-desc":
        items.sort(
            key=lambda r: (r.title.casefold(), r.id),
            reverse=True,
        )

    elif sort == "owner-asc":
        items.sort(key=lambda r: (r.owner.casefold(), r.id))

    elif sort == "owner-desc":
        items.sort(
            key=lambda r: (r.owner.casefold(), r.id),
            reverse=True,
        )

    total = len(items)

    return RecordListResponse(
        items=items[offset:offset + limit],
        total=total,
        limit=limit,
        offset=offset,
    )


# -----------------------------
# GET SINGLE RECORD
# -----------------------------

@app.get(
    "/records/{record_id}",
    response_model=Record,
    responses={
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
def get_record(record_id: int = Path(ge=1)) -> Record:
    with records_lock:
        record = records.get(record_id)

    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Record not found",
        )

    return record


# -----------------------------
# UPDATE RECORD
# -----------------------------

@app.patch(
    "/records/{record_id}",
    response_model=Record,
    responses={
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
def update_record(
    record_id: int,
    payload: RecordUpdate,
) -> Record:

    if record_id <= 0:
        raise HTTPException(
            status_code=422,
            detail="Invalid record ID",
        )

    changes = payload.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=422,
            detail="Empty update",
        )

    with records_lock:
        old = records.get(record_id)

        if old is None:
            raise HTTPException(
                status_code=404,
                detail="Record not found",
            )

        updated = old.model_copy(
            update={
                **changes,
                "updated_at": current_timestamp(),
            }
        )

        records[record_id] = updated

    return updated


# -----------------------------
# STATUS TRANSITION
# -----------------------------

@app.post(
    "/records/{record_id}/transition",
    response_model=Record,
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
def transition_record(
    record_id: int,
    payload: TransitionRequest,
) -> Record:

    if record_id <= 0:
        raise HTTPException(
            status_code=422,
            detail="Invalid record ID",
        )

    allowed: dict[Status, list[Status]] = {
        "new": ["in_review"],
        "in_review": ["approved", "rejected"],
        "approved": ["fulfilled"],
        "fulfilled": [],
        "rejected": [],
    }

    with records_lock:
        old = records.get(record_id)

        if old is None:
            raise HTTPException(
                status_code=404,
                detail="Record not found",
            )

        if payload.status not in allowed[old.status]:
            raise HTTPException(
                status_code=409,
                detail="Illegal transition",
            )

        updated = old.model_copy(
            update={
                "status": payload.status,
                "updated_at": current_timestamp(),
            }
        )

        records[record_id] = updated

    return updated