from conftest import create_contact, create_deal, create_organization


def test_organization_crud_search_sort_and_missing_name(client):
    first = create_organization(client, "Zeta Studio")
    second = create_organization(client, "Alpha Studio")
    assert client.get("/api/organizations?search=zeta").json()[0]["id"] == first["id"]
    assert [
        r["name"] for r in client.get("/api/organizations?sort=name&order=asc").json()
    ][:2] == ["Alpha Studio", "Elm & Iron"]
    updated = client.put(
        f"/api/organizations/{first['id']}",
        json={"name": "Beta Studio", "industry": "Design"},
    )
    assert updated.status_code == 200 and updated.json()["industry"] == "Design"
    assert client.delete(f"/api/organizations/{second['id']}").status_code == 200
    assert all(r["id"] != second["id"] for r in client.get("/api/organizations").json())
    assert client.post("/api/organizations", json={"name": " "}).status_code == 422


def test_contacts_status_search_stable_sort_and_organization_validation(client):
    org = create_organization(client)
    a = create_contact(client, org["id"], "Ari", "lead")
    create_contact(client, org["id"], "Bea", "qualified")
    create_contact(client, org["id"], "Cal", "customer")
    for status in ("lead", "qualified", "customer"):
        assert client.get(f"/api/contacts?status={status}").status_code == 200
        assert all(
            c["status"] == status
            for c in client.get(f"/api/contacts?status={status}").json()
        )
    assert client.get("/api/contacts?search=ari").json()[0]["id"] == a["id"]
    assert client.get("/api/contacts?status=unknown").status_code == 422
    assert (
        client.post(
            "/api/contacts",
            json={"name": "No org", "organization_id": 99999, "status": "lead"},
        ).status_code
        == 422
    )
    changed = client.put(
        f"/api/contacts/{a['id']}",
        json={"name": "Ari New", "organization_id": org["id"], "status": "customer"},
    )
    assert changed.status_code == 200
    assert client.get("/api/contacts?status=customer").status_code == 200


def test_deal_validation_and_stage_probability_independence(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"], status="lead")
    deal = create_deal(client, org["id"], contact["id"], probability=42)
    assert deal["probability"] == 42
    assert client.get("/api/contacts?status=lead").json()[0]["status"] == "lead"
    payload = {
        "name": "Invalid",
        "organization_id": org["id"],
        "primary_contact_id": contact["id"],
        "value_cents": -1,
    }
    assert client.post("/api/deals", json=payload).status_code == 422
    payload["value_cents"] = 100
    payload["probability"] = 101
    assert client.post("/api/deals", json=payload).status_code == 422
    payload["probability"] = 50.5
    assert client.post("/api/deals", json=payload).status_code == 422
    other_org = create_organization(client, "Other")
    payload.update(probability=50, organization_id=other_org["id"])
    assert client.post("/api/deals", json=payload).status_code == 422
    update_payload = {
        "name": "Updated",
        "organization_id": org["id"],
        "primary_contact_id": contact["id"],
        "stage": "New",
        "value_cents": 12000,
        "probability": 42,
    }
    assert (
        client.put(f"/api/deals/{deal['id']}", json=update_payload).status_code == 200
    )
    update_payload["stage"] = "Proposal"
    assert (
        client.put(f"/api/deals/{deal['id']}", json=update_payload).status_code == 409
    )
    assert client.get("/api/deals/999999").status_code == 404


def test_create_won_lost_and_closed_contact_reference(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    won = create_deal(
        client, org["id"], contact["id"], stage="Won", value_cents=5123, probability=42
    )
    lost = create_deal(client, org["id"], contact["id"], stage="Lost", probability=77)
    assert (
        won["probability"] == 100
        and won["won_value_cents"] == 5123
        and won["actual_close_date"]
    )
    assert lost["probability"] == 0 and lost["actual_close_date"]
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 200
    response = client.get(f"/api/deals/{won['id']}").json()["deal"]
    assert response["primary_contact"] is None
    assert response["primary_contact_id"] is None
    edit = {
        "name": "Renamed",
        "organization_id": org["id"],
        "primary_contact_id": contact["id"],
        "stage": "Won",
        "value_cents": 6000,
    }
    assert client.put(f"/api/deals/{won['id']}", json=edit).status_code == 200
    edit["organization_id"] = create_organization(client, "Changed organization")["id"]
    assert client.put(f"/api/deals/{won['id']}", json=edit).status_code == 404
