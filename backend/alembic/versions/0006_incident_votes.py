"""Add incident_votes table for community real/fake verification.

Revision ID: 0006_incident_votes
Revises: 0005_phase7_ai
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0006_incident_votes"
down_revision: str | Sequence[str] | None = "0005_phase7_ai"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "incident_votes",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "incident_id",
            sa.String(36),
            sa.ForeignKey("incidents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("voter_key", sa.String(128), nullable=False),
        sa.Column("vote", sa.String(16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("incident_id", "voter_key", name="uq_incident_voter"),
    )
    op.create_index("ix_incident_votes_incident_id", "incident_votes", ["incident_id"])


def downgrade() -> None:
    op.drop_table("incident_votes")
