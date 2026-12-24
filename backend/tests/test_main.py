import pytest
from fastapi.testclient import TestClient
import main

client = TestClient(main.app)


@pytest.fixture(autouse=True)
def reset_storage():
    main.records.clear()
    main.next_id = 1


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_create_record():
    response = client.post("/records", json={
        "title": "Test Record",
        "description": "Testing API",
        "owner": "Gladys",
        "category": "software"
    })
    assert response.status_code == 201


def test_list_records():
    response = client.get("/records")
    assert response.status_code == 200


def test_invalid_record():
    response = client.post("/records", json={
        "title": "AB",
        "description": "",
        "owner": "Gladys",
        "category": "software"
    })
    assert response.status_code == 422


def test_record_not_found():
    response = client.get("/records/999")
    assert response.status_code == 404