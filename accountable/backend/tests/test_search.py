from datetime import datetime, timezone

from sqlalchemy import update

from backend.db.engine import get_engine
from backend.db.tables import organizations


def test_search_groups_case_insensitive_name_matches(client):
    organization = client.post("/api/organizations", json={"name": "Acme North"}).json()
    contact = client.post(
        "/api/contacts",
        json={
            "name": "Mina Contact",
            "organization_id": organization["id"],
            "status": "lead",
        },
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Big Renewal",
            "organization_id": organization["id"],
            "primary_contact_id": contact["id"],
            "value_cents": 100,
        },
    ).json()

    response = client.get("/api/search?q=ACM")
    assert response.status_code == 200
    assert response.json()["organizations"] == [
        {"id": organization["id"], "name": "Acme North"}
    ]
    assert response.json()["contacts"] == []
    assert response.json()["deals"] == []

    assert client.get("/api/search?q=mina").json()["contacts"][0]["id"] == contact["id"]
    assert client.get("/api/search?q=RENEW").json()["deals"][0]["id"] == deal["id"]


def test_search_excludes_hidden_records(client):
    organization = client.post(
        "/api/organizations", json={"name": "Hidden Acme"}
    ).json()
    with get_engine().begin() as connection:
        connection.execute(
            update(organizations)
            .where(organizations.c.id == organization["id"])
            .values(deleted_at=datetime.now(timezone.utc))
        )
    response = client.get("/api/search?q=hidden")
    assert response.json() == {"organizations": [], "contacts": [], "deals": []}


def test_search_handles_unicode_case_and_literal_wildcards(client):
    organization = client.post(
        "/api/organizations", json={"name": "Émile Conseil"}
    ).json()
    assert client.get("/api/search?q=ÉMILE").json()["organizations"] == [
        {"id": organization["id"], "name": "Émile Conseil"}
    ]
    assert client.get("/api/search?q=%25").json() == {
        "organizations": [],
        "contacts": [],
        "deals": [],
    }


def test_search_requires_authentication(client):
    response = client.get("/api/search?q=anything", headers={"Authorization": ""})
    assert response.status_code == 401
