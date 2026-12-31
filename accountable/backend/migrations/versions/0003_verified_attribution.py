"""store verified user identifiers for attribution

Revision ID: 0003_verified_attribution
Revises: 0002_multi_user
"""

from alembic import op
import sqlalchemy as sa

revision = "0003_verified_attribution"
down_revision = "0002_multi_user"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    for table_name in ("organizations", "contacts", "deals", "activities"):
        columns = {
            column["name"] for column in sa.inspect(bind).get_columns(table_name)
        }
        if "created_by_id" not in columns:
            op.add_column(table_name, sa.Column("created_by_id", sa.String()))
        if "updated_by_id" not in columns:
            op.add_column(table_name, sa.Column("updated_by_id", sa.String()))
        bind.execute(
            sa.text(
                f"UPDATE {table_name} "
                "SET created_by_id = COALESCE(created_by_id, 'legacy'), "
                "updated_by_id = COALESCE(updated_by_id, 'legacy')"
            )
        )


def downgrade():
    for table_name in ("activities", "deals", "contacts", "organizations"):
        op.drop_column(table_name, "updated_by_id")
        op.drop_column(table_name, "created_by_id")
