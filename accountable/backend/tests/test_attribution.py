def test_mutations_record_creator_and_last_editor(client):
    organization = client.post(
        "/api/organizations", json={"name": "Attributed organization"}
    ).json()
    assert organization["created_by"] == "Test User"
    assert organization["updated_by"] == "Test User"
    assert organization["created_by_id"] == "test-user"
    assert organization["updated_by_id"] == "test-user"

    updated = client.put(
        f"/api/organizations/{organization['id']}",
        json={"name": "Renamed organization"},
    ).json()
    assert updated["created_by"] == "Test User"
    assert updated["updated_by"] == "Test User"

    contact = client.post(
        "/api/contacts",
        json={
            "name": "Attributed contact",
            "organization_id": organization["id"],
            "status": "lead",
        },
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Attributed deal",
            "organization_id": organization["id"],
            "primary_contact_id": contact["id"],
            "value_cents": 100,
        },
    ).json()
    activity = client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "Attributed activity",
            "event_time": "2026-12-29T12:00:00Z",
            "contact_id": contact["id"],
        },
    ).json()
    for record in (contact, deal, activity):
        assert record["created_by"] == "Test User"
        assert record["updated_by"] == "Test User"
        assert record["created_by_id"] == "test-user"
        assert record["updated_by_id"] == "test-user"
