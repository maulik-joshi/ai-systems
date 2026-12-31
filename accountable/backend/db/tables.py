from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Column,
    Text,
)

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_by_id", String),
    Column("updated_by_id", String),
    Column("deleted_at", DateTime(timezone=True)),
    CheckConstraint("length(trim(name)) > 0", name="ck_organizations_name"),
)
contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("status", String, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_by_id", String),
    Column("updated_by_id", String),
    Column("deleted_at", DateTime(timezone=True)),
    CheckConstraint("length(trim(name)) > 0", name="ck_contacts_name"),
    CheckConstraint(
        "status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"
    ),
)
deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("primary_contact_id", ForeignKey("contacts.id"), nullable=False),
    Column("stage", String, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date),
    Column("actual_close_date", Date),
    Column("won_value_cents", Integer),
    Column("won_at", DateTime(timezone=True)),
    Column("position", Integer, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_by_id", String),
    Column("updated_by_id", String),
    Column("deleted_at", DateTime(timezone=True)),
    CheckConstraint("length(trim(name)) > 0", name="ck_deals_name"),
    CheckConstraint(
        "stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')",
        name="ck_deals_stage",
    ),
    CheckConstraint("value_cents >= 0", name="ck_deals_value_nonnegative"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
    CheckConstraint("position >= 0", name="ck_deals_position"),
)
activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("description", Text, nullable=False),
    Column("event_time", DateTime(timezone=True), nullable=False),
    Column("contact_id", ForeignKey("contacts.id")),
    Column("deal_id", ForeignKey("deals.id")),
    Column("follow_up_date", Date),
    Column("follow_up_done_at", DateTime(timezone=True)),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_by_id", String),
    Column("updated_by_id", String),
    CheckConstraint("type IN ('note', 'call', 'email')", name="ck_activities_type"),
    CheckConstraint(
        "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="ck_activities_link"
    ),
)
deal_stage_events = Table(
    "deal_stage_events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", ForeignKey("deals.id"), nullable=False),
    Column("prior_stage", String, nullable=False),
    Column("new_stage", String, nullable=False),
    Column("event_time", DateTime(timezone=True), nullable=False),
    CheckConstraint(
        "new_stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')",
        name="ck_stage_events_stage",
    ),
)

Index("ix_contacts_organization", contacts.c.organization_id)
Index("ix_contacts_status", contacts.c.status)
Index("ix_deals_organization", deals.c.organization_id)
Index("ix_deals_primary_contact", deals.c.primary_contact_id)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
Index("ix_activities_contact_event", activities.c.contact_id, activities.c.event_time)
Index("ix_activities_deal_event", activities.c.deal_id, activities.c.event_time)
Index(
    "ix_activities_follow_up",
    activities.c.follow_up_date,
    activities.c.follow_up_done_at,
)
Index(
    "ix_stage_events_deal_time",
    deal_stage_events.c.deal_id,
    deal_stage_events.c.event_time,
)
