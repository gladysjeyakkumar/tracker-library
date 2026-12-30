import logging
import os
import re
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Literal

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import (
    InvalidHashError,
    VerificationError,
    VerifyMismatchError,
)
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Path, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload
from starlette.exceptions import HTTPException as StarletteHTTPException

from database import get_db
from models import Owner, Record, User


load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET environment variable is required.")

ALGORITHM = "HS256"
TOKEN_EXPIRE_SECONDS = 900

password_hasher = PasswordHasher()
bearer_scheme = HTTPBearer(auto_error=False)

Category = Literal["hardware", "software", "access", "other"]
Status = Literal["new", "in_review", "approved", "fulfilled", "rejected"]
Role = Literal["requester", "reviewer", "admin"]

SortOption = Literal[
    "id",
    "-id",
    "created_at",
    "-created_at",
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

# In-memory login rate limiter.
# Key: (normalized username, client IP).
failed_logins = defaultdict(deque)
LOGIN_WINDOW_SECONDS = 60
MAX_FAILED_LOGINS = 5

allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

if "*" in allowed_origins:
    raise RuntimeError("ALLOWED_ORIGINS must not contain a wildcard.")

if allowed_origins:
    logger.info("CORS origins configured: %s", allowed_origins)


class RegisterRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    username: str = Field(
        min_length=3,
        max_length=32,
        pattern=r"^[a-z0-9_]+$",
    )
    password: str = Field(min_length=10, max_length=128)


class LoginRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    username: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=1, max_length=128)


class RoleUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Role


class RecordCreate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
    )

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=2000)
    category: Category


class RecordUpdate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
    )

    title: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    category: Category | None = None


class TransitionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Status


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def timestamp(value: datetime | None) -> str | None:
    if value is None:
        return None

    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)

    return value.isoformat()


def api_error(
    status_code: int,
    code: str,
    message: str,
    details=None,
    headers=None,
):
    raise HTTPException(
        status_code=status_code,
        detail={
            "code": code,
            "message": message,
            "details": details or [],
        },
        headers=headers,
    )


def unauthorized():
    api_error(
        401,
        "unauthorized",
        "Authentication is required or the token is invalid.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def forbidden():
    api_error(
        403,
        "forbidden",
        "You are not allowed to perform this action.",
    )


def not_found():
    api_error(
        404,
        "not_found",
        "Resource not found.",
    )


def conflict():
    api_error(
        409,
        "conflict",
        "That change is no longer allowed.",
    )


def get_or_create_owner(db: Session, name: str) -> Owner:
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
        "owner": record.owner_name,
        "category": record.category,
        "status": record.status,
        "created_at": timestamp(record.created_at),
        "updated_at": timestamp(record.updated_at),
    }


def create_access_token(user: User) -> str:
    now = utc_now()

    payload = {
        "sub": str(user.id),
        "iat": now,
        "exp": now + timedelta(seconds=TOKEN_EXPIRE_SECONDS),
    }

    return jwt.encode(payload, JWT_SECRET, algorithm=ALGORITHM)


def clean_expired_login_attempts(key):
    attempts = failed_logins[key]
    cutoff = time.monotonic() - LOGIN_WINDOW_SECONDS

    while attempts and attempts[0] <= cutoff:
        attempts.popleft()


def get_client_ip(request: Request) -> str:
    if request.client:
        return request.client.host

    return "unknown"


def check_login_rate_limit(username: str, client_ip: str):
    key = (username.lower(), client_ip)
    clean_expired_login_attempts(key)

    attempts = failed_logins[key]

    if len(attempts) >= MAX_FAILED_LOGINS:
        remaining = LOGIN_WINDOW_SECONDS - (
            time.monotonic() - attempts[0]
        )

        api_error(
            429,
            "rate_limited",
            "Too many failed login attempts. Try again later.",
            headers={"Retry-After": str(max(1, int(remaining)))},
        )

    return key


def record_failed_login(key):
    failed_logins[key].append(time.monotonic())


def clear_failed_logins(key):
    failed_logins.pop(key, None)


def load_record(
    db: Session,
    record_id: int,
    current_user: User,
) -> Record:
    record = db.scalar(
        select(Record)
        .options(joinedload(Record.owner))
        .where(Record.id == record_id)
    )

    if record is None:
        not_found()

    if (
        current_user.role == "requester"
        and record.user_id != current_user.id
    ):
        not_found()

    return record


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        unauthorized()

    token = credentials.credentials.strip()

    if not token:
        unauthorized()

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET,
            algorithms=[ALGORITHM],
            options={"require": ["exp", "sub"]},
        )

        user_id = int(payload["sub"])

    except (
        jwt.InvalidTokenError,
        ValueError,
        TypeError,
        KeyError,
    ):
        unauthorized()

    user = db.get(User, user_id)

    if user is None:
        unauthorized()

    return user

def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.role != "admin":
        forbidden()

    return current_user


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_username = os.getenv("SEED_ADMIN_USERNAME", "").strip().lower()
    seed_password = os.getenv("SEED_ADMIN_PASSWORD", "")

    if not seed_username or not seed_password:
        raise RuntimeError(
            "SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD are required."
        )

    if not re.fullmatch(r"[a-z0-9_]{3,32}", seed_username):
        raise RuntimeError("SEED_ADMIN_USERNAME is invalid.")

    if not 10 <= len(seed_password) <= 128:
        raise RuntimeError("SEED_ADMIN_PASSWORD must be 10-128 characters.")

    db = next(get_db())

    try:
        existing_admin = db.scalar(
            select(User).where(User.role == "admin").limit(1)
        )

        if existing_admin is None:
            existing_user = db.scalar(
                select(User).where(User.username == seed_username)
            )

            if existing_user is not None:
                existing_user.role = "admin"
                existing_user.password_hash = password_hasher.hash(
                    seed_password
                )
            else:
                db.add(
                    User(
                        username=seed_username,
                        password_hash=password_hasher.hash(seed_password),
                        role="admin",
                        created_at=utc_now(),
                    )
                )

            db.commit()
            logger.info("Initial administrator account configured.")

    except Exception:
        db.rollback()
        logger.exception("Could not configure initial administrator.")
        raise

    finally:
        db.close()

    yield


app = FastAPI(
    title="Tracker API",
    version="2.0.0",
    lifespan=lifespan,
)

if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Authorization", "Content-Type"],
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request, exc):
    if isinstance(exc.detail, dict) and "code" in exc.detail:
        error = exc.detail
    else:
        error = {
            "code": {
                400: "invalid_json",
                401: "unauthorized",
                403: "forbidden",
                404: "not_found",
                405: "method_not_allowed",
                409: "conflict",
            }.get(exc.status_code, "request_error"),
            "message": (
                exc.detail
                if isinstance(exc.detail, str)
                else "The request could not be completed."
            ),
            "details": [],
        }

    return JSONResponse(
        status_code=exc.status_code,
        content={"error": error},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    errors = exc.errors()

    if any(error.get("type") == "json_invalid" for error in errors):
        return JSONResponse(
            status_code=400,
            content={
                "error": {
                    "code": "invalid_json",
                    "message": "Request body contains invalid JSON.",
                    "details": [],
                }
            },
        )

    details = []

    for error in errors:
        location = error.get("loc", ())
        field = str(location[-1]) if location else "request"
        error_type = error.get("type", "")

        if error_type == "string_too_short":
            issue = "too_short"
        elif error_type == "string_too_long":
            issue = "too_long"
        elif error_type == "missing":
            issue = "required"
        elif error_type == "extra_forbidden":
            issue = "not_allowed"
        else:
            issue = "invalid"

        details.append(
            {
                "field": field,
                "issue": issue,
            }
        )

    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "validation_error",
                "message": "Request validation failed.",
                "details": details,
            }
        },
    )


@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    logger.exception("Unexpected server error")

    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "internal_error",
                "message": "Internal server error.",
                "details": [],
            }
        },
    )


@app.get("/health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(select(1))
        return {
            "status": "ok",
            "database": "ok",
        }
    except SQLAlchemyError:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unavailable",
                "database": "down",
            },
        )

# -------------------------
# Authentication endpoints
# -------------------------

@app.post("/auth/register", status_code=201)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
):
    username = payload.username.lower()

    existing_user = db.scalar(
        select(User).where(func.lower(User.username) == username)
    )

    if existing_user is not None:
        api_error(
            409,
            "conflict",
            "That username is already taken.",
        )

    try:
        user = User(
            username=username,
            password_hash=password_hasher.hash(payload.password),
            role="requester",
            created_at=utc_now(),
        )

        db.add(user)
        db.commit()
        db.refresh(user)

        return {
            "id": user.id,
            "username": user.username,
            "role": user.role,
        }

    except IntegrityError:
        db.rollback()
        api_error(
            409,
            "conflict",
            "That username is already taken.",
        )


@app.post("/auth/login")
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    username = payload.username.strip().lower()
    client_ip = get_client_ip(request)

    key = check_login_rate_limit(username, client_ip)

    user = db.scalar(
        select(User).where(func.lower(User.username) == username)
    )

    valid_password = False

    if user is not None:
        try:
            valid_password = password_hasher.verify(
                user.password_hash,
                payload.password,
            )
        except (
            VerifyMismatchError,
            VerificationError,
            InvalidHashError,
        ):
            valid_password = False

    if user is None or not valid_password:
        record_failed_login(key)

        api_error(
            401,
            "unauthorized",
            "Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    clear_failed_logins(key)

    token = create_access_token(user)

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": TOKEN_EXPIRE_SECONDS,
    }


@app.get("/auth/me")
def get_me(
    current_user: User = Depends(get_current_user),
):
    return {
        "id": current_user.id,
        "username": current_user.username,
        "role": current_user.role,
    }


@app.post("/users/{user_id}/role")
def update_user_role(
    payload: RoleUpdateRequest,
    user_id: int = Path(ge=1),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = db.get(User, user_id)

    if user is None:
        not_found()

    user.role = payload.role

    try:
        db.commit()
        db.refresh(user)

        return {
            "id": user.id,
            "username": user.username,
            "role": user.role,
        }

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Could not update user role")
        api_error(
            500,
            "internal_error",
            "Could not update user role.",
        )


# -------------------------
# Record endpoints
# -------------------------

@app.post("/records", status_code=201)
def create_record(
    payload: RecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == "reviewer":
        forbidden()

    try:
        owner = get_or_create_owner(db, current_user.username)
        now = utc_now()

        record = Record(
            title=payload.title.strip(),
            description=payload.description.strip(),
            owner_name=current_user.username,
            owner=owner,
            user_id=current_user.id,
            category=payload.category,
            status="new",
            created_at=now,
            updated_at=now,
        )

        db.add(record)
        db.commit()
        db.refresh(record)

        return serialize_record(load_record(db, record.id, current_user))

    except IntegrityError:
        db.rollback()
        conflict()

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Could not create record")
        api_error(
            500,
            "internal_error",
            "Could not save the record.",
        )


@app.get("/records")
def list_records(
    status: Status | None = Query(default=None),
    category: Category | None = Query(default=None),
    q: str | None = Query(default=None, max_length=120),
    sort: SortOption = Query(default="-id"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        conditions = []

        if status:
            conditions.append(Record.status == status)

        if category:
            conditions.append(Record.category == category)

        if q and q.strip():
            search = f"%{q.strip()}%"
            conditions.append(
                or_(
                    Record.title.ilike(search),
                    Record.description.ilike(search),
                )
            )

        if current_user.role == "requester":
            conditions.append(Record.user_id == current_user.id)

        total = db.scalar(
            select(func.count(Record.id)).where(*conditions)
        ) or 0

        sort_columns = {
            "id": Record.id.asc(),
            "-id": Record.id.desc(),
            "created_at": Record.created_at.asc(),
            "-created_at": Record.created_at.desc(),
            "title": Record.title.asc(),
            "-title": Record.title.desc(),
        }

        query = (
            select(Record)
            .options(joinedload(Record.owner))
            .where(*conditions)
            .order_by(sort_columns[sort])
            .offset(offset)
            .limit(limit)
        )

        records = db.scalars(query).unique().all()

        return {
            "items": [serialize_record(record) for record in records],
            "total": total,
            "limit": limit,
            "offset": offset,
        }

    except SQLAlchemyError:
        logger.exception("Could not list records")
        api_error(
            500,
            "internal_error",
            "Could not retrieve records.",
        )


@app.get("/records/{record_id}")
def get_record(
    record_id: int = Path(ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = load_record(db, record_id, current_user)
    return serialize_record(record)


@app.patch("/records/{record_id}")
def update_record(
    payload: RecordUpdate,
    record_id: int = Path(ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == "reviewer":
        forbidden()

    try:
        record = load_record(db, record_id, current_user)
        updates = payload.model_dump(exclude_unset=True)

        if not updates:
            return serialize_record(record)

        if "title" in updates and updates["title"] is not None:
            record.title = updates["title"].strip()

        if "description" in updates and updates["description"] is not None:
            record.description = updates["description"].strip()

        if "category" in updates and updates["category"] is not None:
            record.category = updates["category"]

        record.updated_at = utc_now()

        db.commit()

        return serialize_record(load_record(db, record_id, current_user))

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError:
        db.rollback()
        conflict()

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Could not update record")
        api_error(
            500,
            "internal_error",
            "Could not save the record.",
        )


@app.post("/records/{record_id}/transition")
def transition_record(
    payload: TransitionRequest,
    record_id: int = Path(ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        record = load_record(db, record_id, current_user)

        allowed_statuses = TRANSITIONS.get(record.status, set())

        if payload.status not in allowed_statuses:
            conflict()

        if current_user.role == "requester":
            if not (
                record.status == "new"
                and payload.status == "in_review"
            ):
                forbidden()

        elif current_user.role == "reviewer":
            if not (
                record.status == "in_review"
                and payload.status in {"approved", "rejected"}
            ):
                forbidden()

        record.status = payload.status
        record.updated_at = utc_now()

        db.commit()

        return serialize_record(load_record(db, record_id, current_user))

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError:
        db.rollback()
        conflict()

    except SQLAlchemyError:
        db.rollback()
        logger.exception("Could not transition record")
        api_error(
            500,
            "internal_error",
            "Could not save the record.",
        )