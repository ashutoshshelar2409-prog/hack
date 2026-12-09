"""Phase 7 AI advisory tables and incident.duplicate_of column.

Revision ID: 0005_phase7_ai
Revises: 0004_phase6_extended
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0005_phase7_ai"
down_revision: str | Sequence[str] | None = "0004_phase6_extended"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "incidents",
        sa.Column(
            "duplicate_of",
            sa.String(36),
            sa.ForeignKey("incidents.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index("ix_incidents_duplicate_of", "incidents", ["duplicate_of"])

    op.create_table(
        "system_config",
        sa.Column("key", sa.String(96), primary_key=True),
        sa.Column("value", sa.String(255), nullable=False),
        sa.Column(
            "updated_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "ai_suggestions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "incident_id",
            sa.String(36),
            sa.ForeignKey("incidents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("feature", sa.String(32), nullable=False),
        sa.Column("output_json", sa.Text(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=True),
        sa.Column("model_version", sa.String(64), nullable=False),
        sa.Column("status", sa.String(24), nullable=False, server_default="PENDING"),
        sa.Column(
            "decided_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ai_suggestions_incident_id", "ai_suggestions", ["incident_id"])
    op.create_index("ix_ai_suggestions_feature", "ai_suggestions", ["feature"])

    op.create_table(
        "ai_feedback",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "suggestion_id",
            sa.String(36),
            sa.ForeignKey("ai_suggestions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("final_value", sa.String(120), nullable=True),
        sa.Column("reason_code", sa.String(64), nullable=True),
        sa.Column(
            "created_by",
            sa.String(36),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ai_feedback_suggestion_id", "ai_feedback", ["suggestion_id"])


def downgrade() -> None:
    op.drop_table("ai_feedback")
    op.drop_table("ai_suggestions")
    op.drop_table("system_config")
    op.drop_index("ix_incidents_duplicate_of", table_name="incidents")
    op.drop_column("incidents", "duplicate_of")
