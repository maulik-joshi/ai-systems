"""initial

Revision ID: 0001_initial
Revises:
"""

from alembic import op
import sqlalchemy as sa

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    existing = set(sa.inspect(bind).get_table_names())

    def create_table_if_missing(name, *columns):
        if name not in existing:
            op.create_table(name, *columns)
            existing.add(name)

    def create_index_if_missing(name, table, columns):
        indexes = {index["name"] for index in sa.inspect(bind).get_indexes(table)}
        if name not in indexes:
            op.create_index(name, table, columns)

    create_table_if_missing(
        "organizations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("website", sa.String()),
        sa.Column("industry", sa.String()),
        sa.Column("notes", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_organizations_name"),
    )
    create_table_if_missing(
        "contacts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("email", sa.String()),
        sa.Column("phone", sa.String()),
        sa.Column("job_title", sa.String()),
        sa.Column(
            "organization_id",
            sa.Integer(),
            sa.ForeignKey("organizations.id"),
            nullable=False,
        ),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_contacts_name"),
        sa.CheckConstraint(
            "status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"
        ),
    )
    create_table_if_missing(
        "deals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column(
            "organization_id",
            sa.Integer(),
            sa.ForeignKey("organizations.id"),
            nullable=False,
        ),
        sa.Column(
            "primary_contact_id",
            sa.Integer(),
            sa.ForeignKey("contacts.id"),
            nullable=False,
        ),
        sa.Column("stage", sa.String(), nullable=False),
        sa.Column("value_cents", sa.Integer(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("expected_close_date", sa.Date()),
        sa.Column("actual_close_date", sa.Date()),
        sa.Column("won_value_cents", sa.Integer()),
        sa.Column("won_at", sa.DateTime(timezone=True)),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True)),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_deals_name"),
        sa.CheckConstraint(
            "stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')",
            name="ck_deals_stage",
        ),
        sa.CheckConstraint("value_cents >= 0", name="ck_deals_value_nonnegative"),
        sa.CheckConstraint(
            "probability BETWEEN 0 AND 100", name="ck_deals_probability"
        ),
        sa.CheckConstraint("position >= 0", name="ck_deals_position"),
    )
    create_table_if_missing(
        "activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("type", sa.String(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("contact_id", sa.Integer(), sa.ForeignKey("contacts.id")),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id")),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("follow_up_done_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "type IN ('note', 'call', 'email')", name="ck_activities_type"
        ),
        sa.CheckConstraint(
            "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="ck_activities_link"
        ),
    )
    create_table_if_missing(
        "deal_stage_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id"), nullable=False),
        sa.Column("prior_stage", sa.String(), nullable=False),
        sa.Column("new_stage", sa.String(), nullable=False),
        sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "new_stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')",
            name="ck_stage_events_stage",
        ),
    )
    create_index_if_missing("ix_contacts_organization", "contacts", ["organization_id"])
    create_index_if_missing("ix_contacts_status", "contacts", ["status"])
    create_index_if_missing("ix_deals_organization", "deals", ["organization_id"])
    create_index_if_missing("ix_deals_primary_contact", "deals", ["primary_contact_id"])
    create_index_if_missing("ix_deals_stage_position", "deals", ["stage", "position"])
    create_index_if_missing(
        "ix_activities_contact_event", "activities", ["contact_id", "event_time"]
    )
    create_index_if_missing(
        "ix_activities_deal_event", "activities", ["deal_id", "event_time"]
    )
    create_index_if_missing(
        "ix_activities_follow_up", "activities", ["follow_up_date", "follow_up_done_at"]
    )
    create_index_if_missing(
        "ix_stage_events_deal_time", "deal_stage_events", ["deal_id", "event_time"]
    )


def downgrade():
    op.drop_index("ix_stage_events_deal_time", table_name="deal_stage_events")
    op.drop_index("ix_activities_follow_up", table_name="activities")
    op.drop_index("ix_activities_deal_event", table_name="activities")
    op.drop_index("ix_activities_contact_event", table_name="activities")
    op.drop_index("ix_deals_stage_position", table_name="deals")
    op.drop_index("ix_deals_primary_contact", table_name="deals")
    op.drop_index("ix_deals_organization", table_name="deals")
    op.drop_index("ix_contacts_status", table_name="contacts")
    op.drop_index("ix_contacts_organization", table_name="contacts")
    op.drop_table("deal_stage_events")
    op.drop_table("activities")
    op.drop_table("deals")
    op.drop_table("contacts")
    op.drop_table("organizations")
