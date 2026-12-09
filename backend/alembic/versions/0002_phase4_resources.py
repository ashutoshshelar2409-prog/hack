"""Phase 4 resource and assignment tables with partial unique index.

Revision ID: 0002_phase4_resources
Revises: 0001_phase1_2_core
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002_phase4_resources"
down_revision: str | Sequence[str] | None = "0001_phase1_2_core"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "resources",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("resource_type", sa.String(32), nullable=False),
        sa.Column("availability_status", sa.String(24), nullable=False, server_default="AVAILABLE"),
        sa.Column("location_text", sa.String(255), nullable=False, server_default=""),
        sa.Column("crew_size", sa.Integer(), nullable=True),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_resources_resource_type", "resources", ["resource_type"])
    op.create_index("ix_resources_availability_status", "resources", ["availability_status"])

    op.create_table(
        "resource_assignments",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "incident_id",
            sa.String(36),
            sa.ForeignKey("incidents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "resource_id",
            sa.String(36),
            sa.ForeignKey("resources.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "assigned_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("assignment_status", sa.String(24), nullable=False, server_default="ASSIGNED"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("eta_text", sa.String(64), nullable=True),
        sa.Column("assigned_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_resource_assignments_incident_id", "resource_assignments", ["incident_id"])
    op.create_index("ix_resource_assignments_resource_id", "resource_assignments", ["resource_id"])
    op.create_index(
        "ix_resource_assignments_assignment_status", "resource_assignments", ["assignment_status"]
    )
    op.create_index(
        "uq_active_resource_assignment",
        "resource_assignments",
        ["resource_id"],
        unique=True,
        sqlite_where=sa.text("assignment_status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SCENE')"),
        postgresql_where=sa.text("assignment_status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SCENE')"),
    )


def downgrade() -> None:
    op.drop_index("uq_active_resource_assignment", table_name="resource_assignments")
    op.drop_table("resource_assignments")
    op.drop_table("resources")
