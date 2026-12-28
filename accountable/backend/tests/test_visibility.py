from conftest import create_contact, create_deal, create_organization


def make_activity(client, *, contact_id=None, deal_id=None):
    return client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "Visible note",
            "event_time": "2026-02-03T12:00:00Z",
            "contact_id": contact_id,
            "deal_id": deal_id,
        },
    )


def test_organization_delete_hides_linked_records_and_activity(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    activity = make_activity(client, deal_id=deal["id"])
    assert activity.status_code == 201
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 200
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    assert client.get(f"/api/activities?deal_id={deal['id']}").status_code == 404
    assert client.get("/api/pipeline").json()["open_gross_cents"] == 230000000


def test_contact_delete_keeps_organization_deal_but_redacts_contact(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    both = make_activity(client, contact_id=contact["id"], deal_id=deal["id"]).json()
    only_deal = make_activity(client, deal_id=deal["id"]).json()
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 200
    assert client.get(f"/api/organizations/{org['id']}").status_code == 200
    response = client.get(f"/api/deals/{deal['id']}").json()["deal"]
    assert (
        response["primary_contact"] is None and response["primary_contact_id"] is None
    )
    timeline = client.get(f"/api/activities?deal_id={deal['id']}").json()
    assert [a["id"] for a in timeline if a["kind"] == "activity"] == [only_deal["id"]]
    assert client.get(f"/api/activities?contact_id={contact['id']}").status_code == 404
    assert client.get(f"/api/activities/{both['id']}").status_code == 404


def test_deal_delete_keeps_active_parents_and_hides_linked_activity(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    activity = make_activity(client, deal_id=deal["id"]).json()
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 200
    assert client.get(f"/api/organizations/{org['id']}").status_code == 200
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 200
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    assert client.get(f"/api/activities?deal_id={deal['id']}").status_code == 404
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404


def test_direct_hidden_reads_and_mutations_are_not_found(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    client.delete(f"/api/contacts/{contact['id']}")
    assert (
        client.put(
            f"/api/contacts/{contact['id']}",
            json={"name": "X", "organization_id": org["id"], "status": "lead"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/activities",
            json={
                "type": "note",
                "description": "Hidden",
                "event_time": "2026-02-03T12:00:00Z",
                "contact_id": contact["id"],
            },
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/activities",
            json={
                "type": "note",
                "description": "Hidden",
                "event_time": "2026-02-03T12:00:00Z",
                "deal_id": deal["id"],
                "contact_id": contact["id"],
            },
        ).status_code
        == 404
    )
    assert client.get(f"/api/activities?contact_id={contact['id']}").status_code == 404
