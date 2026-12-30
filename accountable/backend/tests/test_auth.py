from fastapi.testclient import TestClient

from backend.main import app


def test_api_rejects_requests_without_authentication(client):
    response = client.get("/api/dashboard", headers={"Authorization": ""})
    assert response.status_code == 401


def test_api_accepts_the_deterministic_test_identity(client):
    response = client.get("/api/dashboard")
    assert response.status_code == 200


def test_production_auth_does_not_accept_test_token(client, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", "0")
    with TestClient(
        app, headers={"Authorization": "Bearer test-token"}
    ) as unauthenticated:
        response = unauthenticated.get("/api/dashboard")
    assert response.status_code == 401
