from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

PLATFORMS = ("instagram", "x", "threads", "linkedin")


def now():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Workspace(Base):
    """One workspace per user for now; also holds the automation settings."""
    __tablename__ = "workspaces"
    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String(120), default="My workspace")
    timezone: Mapped[str] = mapped_column(String(64), default="UTC")
    automation_on: Mapped[bool] = mapped_column(Boolean, default=False)
    gen_day: Mapped[int] = mapped_column(Integer, default=6)  # 0=Mon .. 6=Sun
    gen_hour: Mapped[int] = mapped_column(Integer, default=18)
    posts_per_week: Mapped[int] = mapped_column(Integer, default=12)
    tone: Mapped[str] = mapped_column(Text, default="confident, practical, first person, no fluff")
    slots: Mapped[list[str]] = mapped_column(JSON, default=lambda: ["09:00", "17:00"])
    github_repos: Mapped[list[str]] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class SocialAccount(Base):
    __tablename__ = "social_accounts"
    __table_args__ = (UniqueConstraint("workspace_id", "platform"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"), index=True)
    platform: Mapped[str] = mapped_column(String(20))
    external_id: Mapped[str] = mapped_column(String(255), default="")
    access_token_enc: Mapped[str] = mapped_column(Text)  # AES-GCM ciphertext, never plaintext
    refresh_token_enc: Mapped[str | None] = mapped_column(Text)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class WorkEntry(Base):
    __tablename__ = "work_entries"
    id: Mapped[int] = mapped_column(primary_key=True)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(Text)
    is_private: Mapped[bool] = mapped_column(Boolean, default=True)  # client names redacted unless marked public
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Post(Base):
    __tablename__ = "posts"
    id: Mapped[int] = mapped_column(primary_key=True)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(16), default="draft", index=True)  # draft|queued|posted|failed
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)  # UTC
    project: Mapped[str] = mapped_column(String(120), default="")
    hook: Mapped[str] = mapped_column(Text, default="")
    body: Mapped[str] = mapped_column(Text, default="")
    hashtags: Mapped[list[str]] = mapped_column(JSON, default=list)
    image_prompt: Mapped[str] = mapped_column(Text, default="")
    image_url: Mapped[str] = mapped_column(Text, default="")
    platforms: Mapped[list[str]] = mapped_column(JSON, default=lambda: list(PLATFORMS))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    deliveries: Mapped[list["PostDelivery"]] = relationship(lazy="selectin", cascade="all, delete-orphan", order_by="PostDelivery.platform")


class PostDelivery(Base):
    """One row per (post, platform). Unique key makes publishing idempotent across retries."""
    __tablename__ = "post_deliveries"
    __table_args__ = (UniqueConstraint("post_id", "platform"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), index=True)
    platform: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(16), default="pending")  # pending|posted|failed
    external_id: Mapped[str | None] = mapped_column(String(255))
    error: Mapped[str | None] = mapped_column(Text)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
