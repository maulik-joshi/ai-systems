"""add multi-user attribution

Revision ID: 0002_multi_user
Revises: 0001_initial
"""

from alembic import op
import sqlalchemy as sa

revision = "0002_multi_user"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    for table_name in ("organizations", "contacts", "deals", "activities"):
        columns = {
            column["name"] for column in sa.inspect(bind).get_columns(table_name)
        }
        if "created_by" not in columns:
            op.add_column(table_name, sa.Column("created_by", sa.String()))
        if "updated_by" not in columns:
            op.add_column(table_name, sa.Column("updated_by", sa.String()))
        bind.execute(
            sa.text(
                f"UPDATE {table_name} "
                "SET created_by = COALESCE(created_by, 'legacy@example.com'), "
                "updated_by = COALESCE(updated_by, 'legacy@example.com')"
            )
        )


def downgrade():
    for table_name in ("activities", "deals", "contacts", "organizations"):
        op.drop_column(table_name, "updated_by")
        op.drop_column(table_name, "created_by")
