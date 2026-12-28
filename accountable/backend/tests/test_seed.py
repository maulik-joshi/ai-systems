from backend.seed import reset_database, seed_database
from backend.db.engine import get_engine
from backend.db.tables import organizations, deals, activities
from sqlalchemy import select, func
from conftest import create_organization


def test_seed_distribution_and_primary_contacts(client):
    pipeline = client.get("/api/pipeline").json()
    assert pipeline["open_gross_cents"] == 230000000
    assert pipeline["open_expected_cents"] == 78000000
    assert pipeline["stages"]["Won"]["gross_cents"] == 24785000
    assert pipeline["lost_gross_cents"] == 30000000
    assert pipeline["stages"]["Won"]["count"] == 18
    assert (
        sum(
            pipeline["stages"][stage]["count"]
            for stage in ("New", "Qualified", "Proposal", "Negotiation")
        )
        == 8
    )
    assert all(
        row["primary_contact"]
        for stage in pipeline["stages"].values()
        for row in stage["deals"]
    )
    assert len(client.get("/api/contacts?status=lead").json()) > 0
    assert len(client.get("/api/dashboard").json()["followups"]) >= 2


def test_existing_database_is_not_reseeded_and_reset_targets_configured_database(
    client,
):
    created = create_organization(client, "Keep this user organization")
    seed_database()
    assert client.get(f"/api/organizations/{created['id']}").status_code == 200
    reset_database()
    assert client.get(f"/api/organizations/{created['id']}").status_code == 404
    with get_engine().connect() as connection:
        assert (
            connection.execute(
                select(func.count()).select_from(organizations)
            ).scalar_one()
            == 8
        )
        assert (
            connection.execute(select(func.count()).select_from(deals)).scalar_one()
            == 28
        )
        assert (
            connection.execute(
                select(func.count()).select_from(activities)
            ).scalar_one()
            == 4
        )
