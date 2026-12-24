from datetime import datetime, timezone
from zoneinfo import available_timezones
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

Platform = Literal["instagram", "x", "threads", "linkedin"]


def _tz(v: str) -> str:
    if v not in available_timezones():
        raise ValueError("unknown IANA timezone, e.g. Asia/Karachi")
    return v


Timezone = Annotated[str, AfterValidator(_tz)]
# SQLite drops tzinfo; every stored datetime is UTC, so say so in the JSON (browsers read naive ISO as local time)
UTC = Annotated[datetime, AfterValidator(lambda d: d if d.tzinfo else d.replace(tzinfo=timezone.utc))]
Slot = Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


class Schema(BaseModel):
    # camelCase JSON for the Next.js frontend, snake_case in Python
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class SettingsOut(Schema):
    timezone: str
    automation_on: bool
    gen_day: int
    gen_hour: int
    posts_per_week: int
    tone: str
    slots: list[str]
    github_repos: list[str]


class SettingsPatch(Schema):
    timezone: Timezone | None = None
    automation_on: bool | None = None
    gen_day: int | None = Field(None, ge=0, le=6)
    gen_hour: int | None = Field(None, ge=0, le=23)
    posts_per_week: int | None = Field(None, ge=1, le=50)
    tone: str | None = Field(None, max_length=500)
    slots: list[Slot] | None = Field(None, min_length=1, max_length=6)
    github_repos: list[Annotated[str, Field(pattern=r"^[\w.-]+/[\w.-]+$")]] | None = None


class EntryIn(Schema):
    text: str = Field(min_length=1, max_length=2000)
    is_private: bool = True


class EntryOut(EntryIn):
    id: int
    created_at: UTC


class PostPatch(Schema):
    scheduled_at: datetime | None = None
    project: str | None = Field(None, max_length=120)
    hook: str | None = Field(None, max_length=500)
    body: str | None = Field(None, max_length=3000)
    hashtags: list[str] | None = None
    image_prompt: str | None = None
    image_url: str | None = None
    platforms: list[Platform] | None = None


class DeliveryOut(Schema):
    platform: str
    status: str  # pending|sending|posted|failed
    error: str | None
    attempts: int


class PostOut(Schema):
    id: int
    status: str
    scheduled_at: UTC | None
    project: str
    hook: str
    body: str
    hashtags: list[str]
    image_prompt: str
    image_url: str
    platforms: list[str]
    deliveries: list[DeliveryOut]
    created_at: UTC


class AccountOut(Schema):
    platform: Platform
    connected: bool
    expires_at: UTC | None = None
