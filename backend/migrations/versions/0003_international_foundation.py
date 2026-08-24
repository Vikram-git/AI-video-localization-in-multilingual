"""International product foundation: plans, editor segments, glossaries, webhooks, refresh tokens."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0003_international_foundation"
down_revision: Union[str, None] = "0002_call_rooms"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("plan", sa.String(length=32), nullable=False, server_default="free"))
    op.add_column("users", sa.Column("locale", sa.String(length=16), nullable=False, server_default="en"))
    op.add_column("users", sa.Column("region", sa.String(length=8), nullable=True))
    op.add_column("users", sa.Column("email_verified", sa.Boolean(), nullable=False, server_default="false"))
    op.add_column("users", sa.Column("google_sub", sa.String(length=255), nullable=True))
    op.add_column("users", sa.Column("minutes_used_month", sa.Float(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("usage_period_start", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("do_not_train", sa.Boolean(), nullable=False, server_default="true"))
    op.add_column("users", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    op.create_index("ix_users_google_sub", "users", ["google_sub"], unique=True)

    op.add_column("jobs", sa.Column("parent_job_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("jobs", sa.Column("segments", postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.add_column("jobs", sa.Column("original_audio_url", sa.Text(), nullable=True))
    op.add_column("jobs", sa.Column("translation_provider", sa.String(length=50), nullable=True))
    op.add_column("jobs", sa.Column("billed_seconds", sa.Float(), nullable=True))
    op.create_foreign_key("fk_jobs_parent_job_id", "jobs", "jobs", ["parent_job_id"], ["id"], ondelete="SET NULL")

    op.create_table(
        "glossaries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "glossary_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "glossary_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("glossaries.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("source_term", sa.String(length=255), nullable=False),
        sa.Column("target_term", sa.String(length=255), nullable=False),
        sa.Column("do_not_translate", sa.Boolean(), nullable=False, server_default="false"),
        sa.UniqueConstraint("glossary_id", "source_term", name="uq_glossary_source"),
    )
    op.create_table(
        "webhook_endpoints",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column("secret", sa.String(length=128), nullable=False),
        sa.Column("events", sa.String(length=255), nullable=False, server_default="job.completed,job.failed"),
        sa.Column("active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "refresh_tokens",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(length=64), unique=True, nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("refresh_tokens")
    op.drop_table("webhook_endpoints")
    op.drop_table("glossary_entries")
    op.drop_table("glossaries")
    op.drop_constraint("fk_jobs_parent_job_id", "jobs", type_="foreignkey")
    op.drop_column("jobs", "billed_seconds")
    op.drop_column("jobs", "translation_provider")
    op.drop_column("jobs", "original_audio_url")
    op.drop_column("jobs", "segments")
    op.drop_column("jobs", "parent_job_id")
    op.drop_index("ix_users_google_sub", table_name="users")
    op.drop_column("users", "deleted_at")
    op.drop_column("users", "do_not_train")
    op.drop_column("users", "usage_period_start")
    op.drop_column("users", "minutes_used_month")
    op.drop_column("users", "google_sub")
    op.drop_column("users", "email_verified")
    op.drop_column("users", "region")
    op.drop_column("users", "locale")
    op.drop_column("users", "plan")
