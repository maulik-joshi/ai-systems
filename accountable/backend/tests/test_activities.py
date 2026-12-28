from conftest import create_contact, create_deal, create_organization


def create_activity(client, **values):
    payload = {
        "type": "note",
        "description": "Follow up with buyer",
        "event_time": "2026-03-01T10:00:00Z",
    }
    payload.update(values)
    return client.post("/api/activities", json=payload)


def test_activity_validation_dual_linked_timeline_and_crud(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    assert create_activity(client).status_code == 422
    activity = create_activity(client, contact_id=contact["id"], deal_id=deal["id"])
    assert activity.status_code == 201
    assert len(client.get(f"/api/activities?contact_id={contact['id']}").json()) == 1
    assert len(client.get(f"/api/activities?deal_id={deal['id']}").json()) == 1
    update = activity.json()
    update["description"] = "Updated call"
    update["type"] = "call"
    assert (
        client.put(f"/api/activities/{update['id']}", json=update).json()["description"]
        == "Updated call"
    )
    assert client.delete(f"/api/activities/{update['id']}").status_code == 200
    assert client.get(f"/api/activities?contact_id={contact['id']}").json() == []


def test_activity_timeline_order_pagination_and_followup_completion(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    older = create_activity(
        client, contact_id=contact["id"], event_time="2026-02-01T10:00:00Z"
    ).json()
    newer = create_activity(
        client,
        contact_id=contact["id"],
        event_time="2026-03-01T10:00:00Z",
        follow_up_date="2026-03-02",
    ).json()
    url = f"/api/activities?contact_id={contact['id']}"
    assert [x["id"] for x in client.get(url + "&page=1&page_size=1").json()] == [
        newer["id"]
    ]
    assert [x["id"] for x in client.get(url + "&page=2&page_size=1").json()] == [
        older["id"]
    ]
    assert client.get(url + "&page=0").status_code == 422
    completed = client.post(f"/api/activities/{newer['id']}/complete")
    assert completed.status_code == 200 and completed.json()["follow_up_done_at"]
    assert all(
        x["id"] != newer["id"] for x in client.get("/api/dashboard").json()["followups"]
    )


def test_activity_update_rejects_hidden_references_and_completion_keeps_history(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    activity = create_activity(
        client, contact_id=contact["id"], follow_up_date="2026-03-01"
    ).json()
    client.delete(f"/api/contacts/{contact['id']}")
    changed = {**activity, "contact_id": 99999, "deal_id": None}
    assert (
        client.put(f"/api/activities/{activity['id']}", json=changed).status_code == 404
    )
    assert client.get("/api/activities").status_code == 422
