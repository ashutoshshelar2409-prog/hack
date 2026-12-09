"""Phase 5 public safety tables: shelters, safety_guidance, emergency_contacts.

Revision ID: 0003_phase5_public_safety
Revises: 0002_phase4_resources
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0003_phase5_public_safety"
down_revision: str | Sequence[str] | None = "0002_phase4_resources"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "shelters",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("address", sa.String(500), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=True),
        sa.Column("facilities", sa.Text(), nullable=False, server_default=""),
        sa.Column("facility_tags", sa.String(255), nullable=False, server_default=""),
        sa.Column("contact_name", sa.String(120), nullable=True),
        sa.Column("contact_phone", sa.String(64), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("status", sa.String(24), nullable=False, server_default="OPEN"),
        sa.Column("accessibility_notes", sa.Text(), nullable=True),
        sa.Column("opening_hours_text", sa.String(255), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_shelters_is_active", "shelters", ["is_active"])

    op.create_table(
        "safety_guidance",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("disaster_type", sa.String(32), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("evacuation_instructions", sa.Text(), nullable=False),
        sa.Column("safety_guidelines", sa.Text(), nullable=False),
        sa.Column("emergency_contacts", sa.Text(), nullable=False, server_default=""),
        sa.Column("language", sa.String(16), nullable=False, server_default="en"),
        sa.Column("source_reference", sa.String(255), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ix_safety_guidance_disaster_type", "safety_guidance", ["disaster_type"])

    op.create_table(
        "emergency_contacts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("label", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(64), nullable=False),
        sa.Column("category", sa.String(48), nullable=False),
        sa.Column("region", sa.String(120), nullable=False, server_default="General"),
        sa.Column("verified_by", sa.String(120), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ix_emergency_contacts_category", "emergency_contacts", ["category"])


def downgrade() -> None:
    op.drop_table("emergency_contacts")
    op.drop_table("safety_guidance")
    op.drop_table("shelters")
