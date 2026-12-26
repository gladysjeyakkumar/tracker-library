
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main
from models import Base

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
    yield


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_create_record():
    response = client.post(
        "/records",
        json={
            "title": "Test Record",
            "description": "Testing API",
            "owner": "Gladys",
            "category": "software",
        },
    )
    assert response.status_code == 201
    assert response.json()["title"] == "Test Record"


def test_list_records():
    response = client.get("/records")
    assert response.status_code == 200
    assert response.json()["total"] == 0


def test_invalid_record():
    response = client.post(
        "/records",
        json={
            "title": "AB",
            "description": "",
            "owner": "Gladys",
            "category": "software",
        },
    )
    assert response.status_code == 422


def test_record_not_found():
    response = client.get("/records/999")
    assert response.status_code == 404
