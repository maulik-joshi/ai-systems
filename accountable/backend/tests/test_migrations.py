from datetime import datetime, timezone
import shutil
import sqlalchemy as sa
import pytest
from backend.db.engine import get_engine
from backend.db.migrate import upgrade_database
from backend.db.tables import organizations


def test_initial_migration_creates_schema_and_records_revision(client):
    with get_engine().connect() as connection:
        inspector = sa.inspect(connection)
        assert {
            "organizations",
            "contacts",
            "deals",
            "activities",
            "deal_stage_events",
        } <= set(inspector.get_table_names())
        assert "ix_deals_stage_position" in {
            index["name"] for index in inspector.get_indexes("deals")
        }
        assert (
            connection.execute(
                sa.text("select version_num from alembic_version")
            ).scalar_one()
            == "0003_verified_attribution"
        )


def test_upgrade_adopts_populated_unversioned_database_without_reseeding(
    tmp_path, monkeypatch
):
    path = tmp_path / "legacy.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    legacy = sa.create_engine(f"sqlite:///{path}")
    with legacy.begin() as connection:
        connection.execute(
            sa.text(
                "CREATE TABLE organizations (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, website VARCHAR, industry VARCHAR, notes TEXT, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, deleted_at DATETIME)"
            )
        )
        connection.execute(
            sa.text(
                "INSERT INTO organizations VALUES (7, 'Legacy customer', NULL, NULL, NULL, '2026-01-01', '2026-01-01', NULL)"
            )
        )
        connection.execute(
            sa.text(
                "CREATE TABLE contacts (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, email VARCHAR, phone VARCHAR, job_title VARCHAR, organization_id INTEGER NOT NULL, status VARCHAR NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, deleted_at DATETIME)"
            )
        )
        connection.execute(
            sa.text(
                "CREATE TABLE deals (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, organization_id INTEGER NOT NULL, primary_contact_id INTEGER NOT NULL, stage VARCHAR NOT NULL, value_cents INTEGER NOT NULL, probability INTEGER NOT NULL, expected_close_date DATE, actual_close_date DATE, won_value_cents INTEGER, won_at DATETIME, position INTEGER NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, deleted_at DATETIME)"
            )
        )
        connection.execute(
            sa.text(
                "CREATE TABLE activities (id INTEGER PRIMARY KEY, type VARCHAR NOT NULL, description TEXT NOT NULL, event_time DATETIME NOT NULL, contact_id INTEGER, deal_id INTEGER, follow_up_date DATE, follow_up_done_at DATETIME, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)"
            )
        )
        connection.execute(
            sa.text(
                "CREATE TABLE deal_stage_events (id INTEGER PRIMARY KEY, deal_id INTEGER NOT NULL, prior_stage VARCHAR NOT NULL, new_stage VARCHAR NOT NULL, event_time DATETIME NOT NULL)"
            )
        )
    upgrade_database()
    upgrade_database()
    with sa.create_engine(f"sqlite:///{path}").connect() as connection:
        assert (
            connection.execute(
                sa.text("select name from organizations where id=7")
            ).scalar_one()
            == "Legacy customer"
        )
        assert (
            connection.execute(
                sa.text("select version_num from alembic_version")
            ).scalar_one()
            == "0003_verified_attribution"
        )
        assert (
            connection.execute(
                sa.text("select created_by from organizations where id=7")
            ).scalar_one()
            == "legacy@example.com"
        )


def test_migration_failure_is_reported_without_seed(tmp_path, monkeypatch):
    import backend.db.migrate as migrate

    path = tmp_path / "broken.db"
    path.write_text("not a sqlite database", encoding="utf-8")
    monkeypatch.setattr(migrate, "database_path", lambda: path)
    with pytest.raises(Exception):
        upgrade_database()
    assert path.read_text(encoding="utf-8") == "not a sqlite database"


def test_backup_restores_data_after_upgrade_failure(tmp_path, monkeypatch):
    path = tmp_path / "recover.db"
    backup = tmp_path / "recover.db.pre-upgrade.bak"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    upgrade_database()
    original = sa.create_engine(f"sqlite:///{path}")
    with original.begin() as connection:
        connection.execute(
            organizations.insert().values(
                name="Backup customer",
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
        )
    original.dispose()
    shutil.copy2(path, backup)

    path.write_text("failed migration database", encoding="utf-8")
    with pytest.raises(Exception):
        upgrade_database()
    shutil.copy2(backup, path)

    with sa.create_engine(f"sqlite:///{path}").connect() as connection:
        assert (
            connection.execute(sa.select(organizations.c.name)).scalar_one()
            == "Backup customer"
        )
