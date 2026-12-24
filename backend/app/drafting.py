"""Turns a week of work-log entries into draft posts with Claude (structured output)."""
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import anthropic
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Post, WorkEntry, Workspace, now

MODEL = "claude-sonnet-5-5"  # chosen in PLAN.md §3.2


class Draft(BaseModel):
    project: str
    hook: str
    body: str
    hashtags: list[str]
    image_prompt: str


class Drafts(BaseModel):
    posts: list[Draft]


class DraftingError(Exception):
    pass


class NothingToDraft(Exception):
    pass


class WeekTaken(Exception):
    pass


def build_prompt(entries: list[tuple[str, bool]], count: int, tone: str) -> str:
    log = "\n".join(f"- {'[private] ' if private else ''}{text}" for text, private in entries)
    return f"""You write social media posts for a freelance developer/designer who builds in public.
Using ONLY the work log below, write exactly {count} distinct posts for next week.
Tone: {tone}.

Each post:
- project: short project name
- hook: one punchy first line
- body: 2-5 short lines on what was done and what was learned or achieved
- hashtags: 4-8 tags, without the # sign
- image_prompt: one sentence describing a fitting image

Entries marked [private] are client work: never name the client, their company, people, secrets or figures.
Say "a client" instead. Unmarked entries are public and may be named.
Do not invent work that is not in the log.

WORK LOG:
{log}"""


def draft_with_claude(entries: list[tuple[str, bool]], count: int, tone: str) -> list[Draft]:
    try:
        client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
        response = client.beta.messages.parse(
            model=MODEL,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",  # if Claude declines, the API retries on a fallback model
            output_format=Drafts,
            messages=[{"role": "user", "content": build_prompt(entries, count, tone)}],
        )
    except anthropic.AuthenticationError as e:
        raise DraftingError("Claude API key missing or invalid (set ANTHROPIC_API_KEY in backend/.env)") from e
    except anthropic.RateLimitError as e:
        raise DraftingError("Claude API rate limit hit, try again in a minute") from e
    except anthropic.APIError as e:
        raise DraftingError(f"Claude API error: {e}") from e
    except ValueError as e:  # pydantic ValidationError on cut-off JSON
        raise DraftingError("Claude returned malformed drafts") from e
    if response.stop_reason != "end_turn" or response.parsed_output is None:
        raise DraftingError(f"Claude stopped early ({response.stop_reason})")
    return response.parsed_output.posts[:count]


def next_week_slots(tz_name: str, slots: list[str], count: int, today: date | None = None) -> list[datetime]:
    """Spread `count` posts over next Monday..Sunday using the daily slots; returns UTC-aware datetimes."""
    tz = ZoneInfo(tz_name)
    today = today or datetime.now(tz).date()
    monday = today + timedelta(days=(7 - today.weekday()) or 7)  # strictly after today
    out = []
    for n in range(count):
        day = monday + timedelta(days=(n // len(slots)) % 7)
        h, m = map(int, slots[n % len(slots)].split(":"))
        out.append(datetime.combine(day, time(h, m), tz).astimezone(ZoneInfo("UTC")))
    return out


def generate_week(db: Session, ws: Workspace, drafter, today: date | None = None) -> list[Post]:
    """Draft next week from the last 8 days of the log. Used by the API button and the Sunday autopilot.
    Posts are saved as drafts: nothing publishes until the user approves it."""
    entries = db.scalars(select(WorkEntry).where(WorkEntry.workspace_id == ws.id, WorkEntry.created_at >= now() - timedelta(days=8))
                         .order_by(WorkEntry.created_at)).all()
    if not entries:
        raise NothingToDraft("no work log entries in the last week")
    times = next_week_slots(ws.timezone, ws.slots, ws.posts_per_week, today)
    # one generation per week: a double click (or the autopilot after a manual run) must not pay for a second batch
    if db.scalar(select(Post.id).where(Post.workspace_id == ws.id, Post.scheduled_at >= times[0],
                                       Post.scheduled_at < times[0] + timedelta(days=7)).limit(1)):
        raise WeekTaken("next week already has posts; delete them to regenerate")
    drafts = drafter([(e.text, e.is_private) for e in entries], ws.posts_per_week, ws.tone)
    posts = [Post(workspace_id=ws.id, scheduled_at=t, project=d.project[:120], hook=d.hook, body=d.body,
                  hashtags=[h.lstrip("#").strip() for h in d.hashtags if h.strip("# ")], image_prompt=d.image_prompt)
             for d, t in zip(drafts, times)]
    db.add_all(posts)
    db.commit()
    return posts
