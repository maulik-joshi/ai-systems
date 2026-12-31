from datetime import datetime, timezone, timedelta
from typing import Any
from sqlalchemy import delete, select
from backend.db.engine import get_engine
from backend.db.migrate import upgrade_database
from backend.db.tables import (
    organizations,
    contacts,
    deals,
    activities,
    deal_stage_events,
)


def inserted_id(result: Any) -> int:
    value = result.inserted_primary_key[0]
    if value is None:
        raise RuntimeError("Insert did not return a primary key")
    return int(value)


def current_time():
    return datetime.now(timezone.utc)


def reset_database():
    upgrade_database()
    engine = get_engine()
    with engine.begin() as c:
        c.execute(delete(deal_stage_events))
        c.execute(delete(activities))
        c.execute(delete(deals))
        c.execute(delete(contacts))
        c.execute(delete(organizations))
    seed_database(force=True)


def seed_database(force=False):
    engine = get_engine()
    upgrade_database()
    with engine.begin() as c:
        if not force and c.execute(select(organizations.c.id).limit(1)).first():
            return
        now = current_time()
        today = now.date()
        seed_actor = "seed@example.com"
        seed_actor_id = "seed"
        org_names = [
            (
                "Kitewell Labs",
                "kitewell.example",
                "Technology",
                "Systems and analytics",
            ),
            ("Harbor & Pine", "harborpine.example", "Retail", "Retail operations"),
            (
                "Northstar Works",
                "northstar.example",
                "Manufacturing",
                "Industrial manufacturing",
            ),
            (
                "Elm & Iron",
                "elmiron.example",
                "Construction",
                "Commercial construction",
            ),
            (
                "Redwood Transit",
                "redwood.example",
                "Transportation",
                "Regional transit",
            ),
            (
                "Hearthside Supply",
                "hearthside.example",
                "Wholesale",
                "Facilities supply",
            ),
            (
                "Granite & Field",
                "granite.example",
                "Consulting",
                "Operations consulting",
            ),
            (
                "Pioneer Freight",
                "pioneer.example",
                "Logistics",
                "Freight and logistics",
            ),
        ]
        org_ids = []
        for i, (name, website, industry, notes) in enumerate(org_names, 1):
            r = c.execute(
                organizations.insert().values(
                    name=name,
                    website=website,
                    industry=industry,
                    notes=notes,
                    created_at=now,
                    updated_at=now,
                    created_by=seed_actor,
                    updated_by=seed_actor,
                    created_by_id=seed_actor_id,
                    updated_by_id=seed_actor_id,
                )
            )
            org_ids.append(inserted_id(r))
        contact_ids = []
        statuses = ["lead", "qualified", "customer"]
        names = [
            "Amara Cole",
            "Mateo Reed",
            "Zoe Turner",
            "Theo Grant",
            "Iris Bell",
            "Nora Wells",
            "Owen Price",
            "Samira Jones",
        ]
        for i, (oid, name) in enumerate(zip(org_ids, names), 1):
            r = c.execute(
                contacts.insert().values(
                    name=name,
                    email=name.lower().replace(" ", ".") + "@example.com",
                    phone=f"555-010{i}",
                    job_title="Operations Lead",
                    organization_id=oid,
                    status=statuses[(i - 1) % 3],
                    created_at=now,
                    updated_at=now,
                    created_by=seed_actor,
                    updated_by=seed_actor,
                    created_by_id=seed_actor_id,
                    updated_by_id=seed_actor_id,
                )
            )
            contact_ids.append(inserted_id(r))

        open_deals = [
            ("Renewal planning", "New", 50000000, today + timedelta(days=42), 0, 0),
            ("Fleet visibility", "New", 30000000, today + timedelta(days=54), 0, 1),
            (
                "Warehouse rollout",
                "Qualified",
                35000000,
                today + timedelta(days=34),
                1,
                0,
            ),
            (
                "Returns workflow",
                "Qualified",
                25000000,
                today + timedelta(days=54),
                1,
                1,
            ),
            (
                "North America launch",
                "Proposal",
                30000000,
                today + timedelta(days=28),
                2,
                0,
            ),
            (
                "Procurement refresh",
                "Proposal",
                20000000,
                today + timedelta(days=41),
                3,
                1,
            ),
            (
                "Operations platform",
                "Negotiation",
                25000000,
                today - timedelta(days=2),
                3,
                0,
            ),
            (
                "Service contract",
                "Negotiation",
                15000000,
                today + timedelta(days=47),
                6,
                1,
            ),
        ]
        defaults = {
            "New": 10,
            "Qualified": 25,
            "Proposal": 50,
            "Negotiation": 75,
            "Won": 100,
            "Lost": 0,
        }
        positions = {
            "New": 0,
            "Qualified": 0,
            "Proposal": 0,
            "Negotiation": 0,
            "Won": 0,
            "Lost": 0,
        }
        deal_ids = []
        for name, stage, cents, close, org_index, contact_offset in open_deals:
            position = positions[stage]
            positions[stage] += 1
            r = c.execute(
                deals.insert().values(
                    name=name,
                    organization_id=org_ids[org_index],
                    primary_contact_id=contact_ids[org_index],
                    stage=stage,
                    value_cents=cents,
                    probability=defaults[stage],
                    expected_close_date=close,
                    position=position,
                    created_at=now,
                    updated_at=now,
                    created_by=seed_actor,
                    updated_by=seed_actor,
                    created_by_id=seed_actor_id,
                    updated_by_id=seed_actor_id,
                )
            )
            deal_ids.append(inserted_id(r))

        won_values = [
            48000,
            32500,
            12500,
            20000,
            18000,
            16000,
            15000,
            14000,
            12000,
            10000,
            9000,
            8000,
            7000,
            6500,
            6000,
            5500,
            4850,
            3000,
        ]
        won_names = [
            "Regional dispatch",
            "Network expansion",
            "Support suite",
            "Partner portal",
            "Field service",
            "Billing renewal",
            "Site rollout",
            "Data migration",
            "Training program",
            "Security review",
            "Care platform",
            "Route planning",
            "Inventory sync",
            "Vendor portal",
            "Store launch",
            "Service upgrade",
            "Analytics desk",
            "Pilot program",
        ]
        won_values = [v * 100 for v in won_values]
        for i, (name, cents) in enumerate(zip(won_names, won_values)):
            oid = org_ids[i % len(org_ids)]
            cid = contact_ids[i % len(contact_ids)]
            won_at = now - timedelta(days=30 * (i % 12))
            r = c.execute(
                deals.insert().values(
                    name=name,
                    organization_id=oid,
                    primary_contact_id=cid,
                    stage="Won",
                    value_cents=cents,
                    probability=100,
                    actual_close_date=won_at.date(),
                    won_value_cents=cents,
                    won_at=won_at,
                    position=i % 18,
                    created_at=now - timedelta(days=180),
                    updated_at=won_at,
                    created_by=seed_actor,
                    updated_by=seed_actor,
                    created_by_id=seed_actor_id,
                    updated_by_id=seed_actor_id,
                )
            )
            did = inserted_id(r)
            c.execute(
                deal_stage_events.insert().values(
                    deal_id=did,
                    prior_stage="Negotiation",
                    new_stage="Won",
                    event_time=won_at,
                )
            )

        lost = [("Legacy replacement", 170000, 7), ("Discontinued pilot", 130000, 4)]
        for i, (name, cents, org_index) in enumerate(lost):
            r = c.execute(
                deals.insert().values(
                    name=name,
                    organization_id=org_ids[org_index],
                    primary_contact_id=contact_ids[org_index],
                    stage="Lost",
                    value_cents=cents * 100,
                    probability=0,
                    actual_close_date=(now - timedelta(days=45 + i * 20)).date(),
                    position=i,
                    created_at=now - timedelta(days=120),
                    updated_at=now,
                    created_by=seed_actor,
                    updated_by=seed_actor,
                    created_by_id=seed_actor_id,
                    updated_by_id=seed_actor_id,
                )
            )
        c.execute(
            activities.insert().values(
                type="call",
                description="Call with Amara Cole at Northstar Works",
                event_time=now - timedelta(hours=30),
                contact_id=contact_ids[2],
                deal_id=None,
                created_at=now,
                updated_at=now,
                created_by=seed_actor,
                updated_by=seed_actor,
                created_by_id=seed_actor_id,
                updated_by_id=seed_actor_id,
            )
        )
        c.execute(
            activities.insert().values(
                type="note",
                description="Send revised quote",
                event_time=now - timedelta(days=1),
                contact_id=contact_ids[3],
                deal_id=deal_ids[6],
                follow_up_date=today - timedelta(days=1),
                created_at=now,
                updated_at=now,
                created_by=seed_actor,
                updated_by=seed_actor,
                created_by_id=seed_actor_id,
                updated_by_id=seed_actor_id,
            )
        )
        c.execute(
            activities.insert().values(
                type="email",
                description="Confirm budget owner",
                event_time=now - timedelta(days=1),
                contact_id=contact_ids[1],
                deal_id=deal_ids[2],
                follow_up_date=today,
                created_at=now,
                updated_at=now,
                created_by=seed_actor,
                updated_by=seed_actor,
                created_by_id=seed_actor_id,
                updated_by_id=seed_actor_id,
            )
        )
        c.execute(
            activities.insert().values(
                type="call",
                description="Check in after demo",
                event_time=now - timedelta(hours=2),
                contact_id=contact_ids[0],
                deal_id=deal_ids[0],
                follow_up_date=today + timedelta(days=2),
                created_at=now,
                updated_at=now,
                created_by=seed_actor,
                updated_by=seed_actor,
                created_by_id=seed_actor_id,
                updated_by_id=seed_actor_id,
            )
        )


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "reset":
        reset_database()
