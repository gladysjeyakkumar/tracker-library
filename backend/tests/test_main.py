
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main
from models import Base, User


TEST_DATABASE_URL = "sqlite://"

engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


main.app.dependency_overrides[main.get_db] = override_get_db

client = TestClient(main.app)


@pytest.fixture(autouse=True)
def reset_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    main.failed_logins.clear()
    yield
    Base.metadata.drop_all(bind=engine)


def create_user(username="gladys", password="TestPassword123!", role="requester"):
    db = TestingSessionLocal()

    user = User(
        username=username,
        password_hash=main.password_hasher.hash(password),
        role=role,
        created_at=datetime.now(timezone.utc),
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    user_id = user.id
    db.close()

    return user_id


def login(username="gladys", password="TestPassword123!"):
    response = client.post(
        "/auth/login",
        json={
            "username": username,
            "password": password,
        },
    )

    assert response.status_code == 200
    return response.json()["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_health():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "database": "ok",
    }


def test_register_user():
    response = client.post(
        "/auth/register",
        json={
            "username": "newuser",
            "password": "StrongPassword123!",
        },
    )

    assert response.status_code == 201
    assert response.json()["username"] == "newuser"
    assert response.json()["role"] == "requester"


def test_duplicate_registration():
    client.post(
        "/auth/register",
        json={
            "username": "newuser",
            "password": "StrongPassword123!",
        },
    )

    response = client.post(
        "/auth/register",
        json={
            "username": "newuser",
            "password": "AnotherPassword123!",
        },
    )

    assert response.status_code == 409


def test_login_and_get_me():
    create_user()

    token = login()

    response = client.get(
        "/auth/me",
        headers=auth_headers(token),
    )

    assert response.status_code == 200
    assert response.json()["username"] == "gladys"
    assert response.json()["role"] == "requester"


def test_invalid_login():
    create_user()

    response = client.post(
        "/auth/login",
        json={
            "username": "gladys",
            "password": "WrongPassword123!",
        },
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_records_require_authentication():
    response = client.get("/records")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_create_and_list_record():
    create_user()
    token = login()

    response = client.post(
        "/records",
        headers=auth_headers(token),
        json={
            "title": "Test Record",
            "description": "Testing authenticated API",
            "category": "software",
        },
    )

    assert response.status_code == 201
    assert response.json()["title"] == "Test Record"
    assert response.json()["owner"] == "gladys"

    listing = client.get(
        "/records",
        headers=auth_headers(token),
    )

    assert listing.status_code == 200
    assert listing.json()["total"] == 1


def test_client_cannot_supply_owner():
    create_user()
    token = login()

    response = client.post(
        "/records",
        headers=auth_headers(token),
        json={
            "title": "Test Record",
            "description": "Testing owner validation",
            "owner": "someone_else",
            "category": "software",
        },
    )

    assert response.status_code == 422


def test_requester_cannot_access_another_users_record():
    create_user("gladys")
    first_token = login("gladys")

    created = client.post(
        "/records",
        headers=auth_headers(first_token),
        json={
            "title": "Private Record",
            "description": "Only the owner can access this",
            "category": "software",
        },
    )

    assert created.status_code == 201
    record_id = created.json()["id"]

    create_user("anotheruser")
    second_token = login("anotheruser")

    response = client.get(
        f"/records/{record_id}",
        headers=auth_headers(second_token),
    )

    assert response.status_code == 404


def test_reviewer_cannot_create_records():
    create_user(role="reviewer")
    token = login()

    response = client.post(
        "/records",
        headers=auth_headers(token),
        json={
            "title": "Reviewer Record",
            "description": "",
            "category": "software",
        },
    )

    assert response.status_code == 403


def test_invalid_record():
    create_user()
    token = login()

    response = client.post(
        "/records",
        headers=auth_headers(token),
        json={
            "title": "AB",
            "description": "",
            "category": "software",
        },
    )

    assert response.status_code == 422


def test_record_not_found():
    create_user()
    token = login()

    response = client.get(
        "/records/999",
        headers=auth_headers(token),
    )

    assert response.status_code == 404
