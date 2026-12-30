import pytest
from fastapi.testclient import TestClient
import backend.db.engine as engine_module


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", "1")
    engine_module.engine = None
    from backend.main import app

    with TestClient(app, headers={"Authorization": "Bearer test-token"}) as c:
        yield c
    engine_module.engine = None


def create_organization(client, name="Test organization"):
    response = client.post("/api/organizations", json={"name": name})
    assert response.status_code == 201, response.text
    return response.json()


def create_contact(client, organization_id, name="Test contact", status="lead"):
    response = client.post(
        "/api/contacts",
        json={"name": name, "organization_id": organization_id, "status": status},
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_deal(client, organization_id, primary_contact_id, **overrides):
    payload = {
        "name": "Test deal",
        "organization_id": organization_id,
        "primary_contact_id": primary_contact_id,
        "stage": "New",
        "value_cents": 10000,
    }
    payload.update(overrides)
    response = client.post("/api/deals", json=payload)
    assert response.status_code == 201, response.text
    return response.json()
