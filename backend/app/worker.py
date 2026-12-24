"""Publishes approved posts when they're due. Run: .venv/bin/python -m app.worker

Delivery rules (one post_deliveries row per post+platform):
- A row is claimed (status 'sending') with a conditional UPDATE before the API call, so two workers
  can never send the same delivery.
- A row still 'sending' at the next tick means we crashed mid-call: the post may or may not be live,
  so it's marked failed and never retried automatically. Double posting is worse than a missed post.
- API errors retry on later ticks, up to MAX_ATTEMPTS.

It also drafts next week for workspaces with the autopilot on, at their chosen day and hour (drafts only;
the user still approves every post).
"""
import logging
import time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import SessionLocal
from .drafting import DraftingError, NothingToDraft, WeekTaken, draft_with_claude, generate_week
from .models import Post, PostDelivery, SocialAccount, Workspace, now
from .publishers import PUBLISHERS

MAX_ATTEMPTS = 3
INTERRUPTED = "interrupted mid-send; check the platform, then re-approve the post to retry"
DRAFT_RETRY = timedelta(hours=1)
log = logging.getLogger("worker")
_draft_failed_at: dict[int, datetime] = {}  # shortcut: in memory, so a restart retries at once; fine for one worker


def _delivery(db: Session, post: Post, platform: str) -> PostDelivery | None:
    d = db.scalar(select(PostDelivery).where(PostDelivery.post_id == post.id, PostDelivery.platform == platform))
    if d:
        return d
    try:
        with db.begin_nested():
            d = PostDelivery(post_id=post.id, platform=platform)
            db.add(d)
        db.commit()
        return d
    except IntegrityError:  # another worker created it first; it owns this delivery
        return None


def _claim(db: Session, d: PostDelivery) -> bool:
    n = db.execute(update(PostDelivery)
                   .where(PostDelivery.id == d.id, PostDelivery.status.in_(["pending", "failed"]),
                          PostDelivery.attempts < MAX_ATTEMPTS)
                   .values(status="sending", attempts=PostDelivery.attempts + 1)).rowcount
    db.commit()
    db.refresh(d)
    return n == 1


def publish_due(db: Session, at: datetime | None = None, publishers=PUBLISHERS) -> int:
    """Send every due delivery once. Returns how many went out."""
    at = at or now()
    sent = 0
    posts = db.scalars(select(Post).where(Post.status == "queued", Post.scheduled_at <= at).order_by(Post.scheduled_at)).all()
    for post in posts:
        accounts = {a.platform: a for a in db.scalars(select(SocialAccount).where(SocialAccount.workspace_id == post.workspace_id))}
        targets = [p for p in post.platforms if p in accounts and p in publishers]
        if not targets:
            log.warning("post %s: no connected account it can publish to", post.id)
            post.status = "failed"
            db.commit()
            continue
        for platform in targets:
            d = _delivery(db, post, platform)
            if d is None or d.status == "posted":
                continue
            if d.status == "sending":  # left over from a crash
                d.status, d.error, d.attempts = "failed", INTERRUPTED, MAX_ATTEMPTS
                db.commit()
                continue
            if not _claim(db, d):
                continue
            acct = accounts[platform]
            try:
                d.external_id = publishers[platform](post, acct)
                d.status, d.error = "posted", None
                sent += 1
                log.info("post %s -> %s (%s)", post.id, platform, d.external_id)
            except Exception as e:
                d.status, d.error = "failed", str(e)[:2000]
                log.warning("post %s -> %s failed (attempt %s): %s", post.id, platform, d.attempts, d.error)
            db.commit()
        ds = db.scalars(select(PostDelivery).where(PostDelivery.post_id == post.id, PostDelivery.platform.in_(targets))).all()
        if len(ds) == len(targets) and all(d.status == "posted" for d in ds):
            post.status = "posted"
        elif any(d.status == "failed" and d.attempts >= MAX_ATTEMPTS for d in ds):
            post.status = "failed"  # partly posted counts as failed: the user should look
        db.commit()
    return sent


def draft_due(db: Session, at: datetime | None = None, drafter=draft_with_claude) -> int:
    """Autopilot: from the chosen weekday and hour on, draft next week once. Returns how many posts were drafted."""
    at = at or now()
    made = 0
    for ws in db.scalars(select(Workspace).where(Workspace.automation_on)).all():
        local = at.astimezone(ZoneInfo(ws.timezone))
        if local.weekday() != ws.gen_day or local.hour < ws.gen_hour:
            continue
        if (t := _draft_failed_at.get(ws.id)) and at - t < DRAFT_RETRY:
            continue
        try:
            made += len(generate_week(db, ws, drafter, today=local.date()))
            log.info("workspace %s: drafted next week", ws.id)
        except (NothingToDraft, WeekTaken):
            pass  # nothing logged yet, or already drafted (by hand or an earlier tick)
        except DraftingError as e:
            _draft_failed_at[ws.id] = at
            log.warning("workspace %s: drafting failed, retrying in an hour: %s", ws.id, e)
    return made


def main(interval: int = 60):
    # shortcut: a plain polling loop, one process; move to ARQ + Redis when Sunday generation and many users need a real queue
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    log.info("worker started, checking every %ss", interval)
    while True:
        try:
            with SessionLocal() as db:
                draft_due(db)
                publish_due(db)
        except Exception:
            log.exception("tick failed")
        time.sleep(interval)


if __name__ == "__main__":
    main()
