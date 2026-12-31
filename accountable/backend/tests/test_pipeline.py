import pytest
from sqlalchemy import update
from conftest import create_contact, create_deal, create_organization
from backend.db.engine import get_engine
from backend.db.tables import deals


@pytest.mark.parametrize(
    ("stage", "probability"),
    [
        ("New", 10),
        ("Qualified", 25),
        ("Proposal", 50),
        ("Negotiation", 75),
        ("Won", 100),
        ("Lost", 0),
    ],
)
def test_stage_defaults_and_direct_closed_initialization(client, stage, probability):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"], stage=stage)
    assert deal["probability"] == probability
    if stage in ("Won", "Lost"):
        assert deal["actual_close_date"]
    if stage == "Won":
        assert deal["won_value_cents"] == deal["value_cents"] and deal["won_at"]


def test_move_resets_probability_records_one_event_and_reorders(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    first = create_deal(client, org["id"], contact["id"], probability=66)
    second = create_deal(client, org["id"], contact["id"], name="Second")
    moved = client.put(
        f"/api/pipeline/deals/{first['id']}/placement",
        json={"stage": "Proposal", "position": 0},
    )
    assert moved.status_code == 200 and moved.json()["probability"] == 50
    timeline = client.get(f"/api/deals/{first['id']}").json()["timeline"]
    assert len([item for item in timeline if item["kind"] == "stage"]) == 1
    reordered = client.put(
        f"/api/pipeline/deals/{second['id']}/placement",
        json={"stage": "New", "position": 0},
    )
    assert reordered.status_code == 200 and reordered.json()["probability"] == 10
    assert client.get(f"/api/deals/{second['id']}").json()["timeline"] == []
    new_order = [
        deal["id"]
        for deal in client.get("/api/pipeline").json()["stages"]["New"]["deals"]
    ]
    assert new_order[:2] == [second["id"], first["id"]] or new_order[0] == second["id"]


def test_closed_stages_are_terminal_but_can_be_reordered(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    won = create_deal(client, org["id"], contact["id"], stage="Won")
    other = create_deal(client, org["id"], contact["id"], stage="Won")
    rejected = client.put(
        f"/api/pipeline/deals/{won['id']}/placement",
        json={"stage": "New", "position": 0},
    )
    assert rejected.status_code == 409
    moved = client.put(
        f"/api/pipeline/deals/{won['id']}/placement",
        json={"stage": "Won", "position": 1},
    )
    assert moved.status_code == 200
    assert moved.json()["won_value_cents"] == won["won_value_cents"]
    assert client.get(f"/api/deals/{won['id']}").json()["timeline"] == []
    assert client.get(f"/api/deals/{other['id']}").status_code == 200


def test_reordering_only_updates_moved_deal_attribution(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    first = create_deal(client, org["id"], contact["id"])
    second = create_deal(client, org["id"], contact["id"], name="Second")
    with get_engine().begin() as connection:
        connection.execute(
            update(deals)
            .where(deals.c.id == first["id"])
            .values(updated_by="Other User", updated_by_id="other-user")
        )
    response = client.put(
        f"/api/pipeline/deals/{second['id']}/placement",
        json={"stage": "New", "position": 0},
    )
    assert response.status_code == 200
    assert (
        client.get(f"/api/deals/{second['id']}").json()["deal"]["updated_by_id"]
        == "test-user"
    )
    assert (
        client.get(f"/api/deals/{first['id']}").json()["deal"]["updated_by_id"]
        == "other-user"
    )


def test_documented_patch_routes_cover_updates_stage_position_and_completion(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    updated = client.patch(
        f"/api/deals/{deal['id']}",
        json={
            "name": "Patched deal",
            "organization_id": org["id"],
            "primary_contact_id": contact["id"],
            "stage": "New",
            "value_cents": 10000,
        },
    )
    assert updated.status_code == 200 and updated.json()["name"] == "Patched deal"
    moved = client.patch(
        f"/api/deals/{deal['id']}/stage", json={"stage": "Proposal", "position": 0}
    )
    assert moved.status_code == 200 and moved.json()["stage"] == "Proposal"
    reordered = client.patch(f"/api/deals/{deal['id']}/position", json={"position": 0})
    assert reordered.status_code == 200 and reordered.json()["stage"] == "Proposal"
    activity = client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "Follow up",
            "event_time": "2026-02-03T12:00:00Z",
            "deal_id": deal["id"],
            "follow_up_date": "2026-02-04",
        },
    ).json()
    completed = client.patch(f"/api/activities/{activity['id']}/completion")
    assert completed.status_code == 200 and completed.json()["follow_up_done_at"]


def test_placement_failure_rolls_back_order_stage_probability_and_events(
    client, monkeypatch
):
    import backend.main as main

    org = create_organization(client)
    contact = create_contact(client, org["id"])
    first = create_deal(client, org["id"], contact["id"], probability=61)
    create_deal(client, org["id"], contact["id"])
    before = [
        x["id"] for x in client.get("/api/pipeline").json()["stages"]["New"]["deals"]
    ]
    original = main.now
    calls = 0

    def fail_after_one_update():
        nonlocal calls
        calls += 1
        if calls == 2:
            raise RuntimeError("injected placement failure")
        return original()

    monkeypatch.setattr(main, "now", fail_after_one_update)
    with pytest.raises(RuntimeError, match="injected"):
        client.put(
            f"/api/pipeline/deals/{first['id']}/placement",
            json={"stage": "Proposal", "position": 0},
        )
    monkeypatch.setattr(main, "now", original)
    after = client.get("/api/pipeline").json()
    assert [x["id"] for x in after["stages"]["New"]["deals"]] == before
    assert client.get(f"/api/deals/{first['id']}").json()["deal"]["probability"] == 61
    assert client.get(f"/api/deals/{first['id']}").json()["timeline"] == []
