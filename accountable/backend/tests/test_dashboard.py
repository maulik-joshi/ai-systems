from conftest import create_contact, create_deal, create_organization


def test_dashboard_totals_use_half_up_and_keep_lost_separate(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"], value_cents=1, probability=50)
    board = client.get("/api/pipeline").json()
    assert board["stages"]["New"]["expected_cents"] == 8000001
    assert board["open_gross_cents"] == 230000001
    assert board["open_expected_cents"] == 78000001
    assert board["lost_gross_cents"] == 30000000
    assert (
        client.put(
            f"/api/pipeline/deals/{deal['id']}/placement",
            json={"stage": "Won", "position": 18},
        ).status_code
        == 200
    )
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["summary"]["open_gross_cents"] == 230000000
    assert dashboard["summary"]["won_revenue_cents"] == 24785000 + 1
    assert sum(month["deals"] for month in dashboard["months"]) == 19


def test_dashboard_wins_use_immutable_snapshot_monthly(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    client.put(
        f"/api/pipeline/deals/{deal['id']}/placement",
        json={"stage": "Won", "position": 18},
    )
    client.put(
        f"/api/deals/{deal['id']}",
        json={
            "name": deal["name"],
            "organization_id": org["id"],
            "primary_contact_id": contact["id"],
            "stage": "Won",
            "value_cents": 99999,
        },
    )
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["summary"]["won_revenue_cents"] == 24785000 + 10000
    assert (
        sum(month["revenue_cents"] for month in dashboard["months"])
        == dashboard["summary"]["won_revenue_cents"]
    )
    assert all(len(month["month"]) == 10 for month in dashboard["months"])


def test_dashboard_preserves_zero_value_win_snapshot(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"], value_cents=0)
    before = client.get("/api/dashboard").json()
    assert (
        client.put(
            f"/api/pipeline/deals/{deal['id']}/placement",
            json={"stage": "Won", "position": 18},
        ).status_code
        == 200
    )
    update = {
        "name": deal["name"],
        "organization_id": org["id"],
        "primary_contact_id": contact["id"],
        "stage": "Won",
        "value_cents": 10000,
    }
    assert client.put(f"/api/deals/{deal['id']}", json=update).status_code == 200
    dashboard = client.get("/api/dashboard").json()
    assert (
        dashboard["summary"]["won_revenue_cents"]
        == before["summary"]["won_revenue_cents"]
    )
    assert sum(month["revenue_cents"] for month in dashboard["months"]) == sum(
        month["revenue_cents"] for month in before["months"]
    )


def test_dashboard_visibility_and_recent_stage_event(client):
    org = create_organization(client)
    contact = create_contact(client, org["id"])
    deal = create_deal(client, org["id"], contact["id"])
    before = client.get("/api/dashboard").json()["summary"]["open_gross_cents"]
    client.put(
        f"/api/pipeline/deals/{deal['id']}/placement",
        json={"stage": "Proposal", "position": 0},
    )
    moved = client.get("/api/dashboard").json()
    assert moved["summary"]["open_gross_cents"] == before
    assert any(
        "moved from New to Proposal" in row["description"] for row in moved["recent"]
    )
    client.delete(f"/api/organizations/{org['id']}")
    hidden = client.get("/api/dashboard").json()
    assert hidden["summary"]["open_gross_cents"] == 230000000
