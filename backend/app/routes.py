from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from .db import get_db
from .drafting import DraftingError, draft_with_claude, next_week_slots
from .models import PLATFORMS, Post, PostDelivery, SocialAccount, WorkEntry, Workspace, now
from .schemas import AccountOut, EntryIn, EntryOut, PostOut, PostPatch, SettingsOut, SettingsPatch

router = APIRouter(prefix="/api")


def current_workspace(db: Session = Depends(get_db)) -> Workspace:
    # shortcut: single-user, first workspace; replace with Clerk JWT -> user -> workspace in Phase 3
    ws = db.scalar(select(Workspace).order_by(Workspace.id).limit(1))
    if not ws:
        ws = Workspace()
        db.add(ws)
        db.commit()
    return ws


def owned(db: Session, model, id: int, ws: Workspace):
    obj = db.get(model, id)
    if not obj or obj.workspace_id != ws.id:
        raise HTTPException(404, "not found")
    return obj


# ---- settings ----
@router.get("/settings", response_model=SettingsOut)
def get_settings(ws: Workspace = Depends(current_workspace)):
    return ws


@router.patch("/settings", response_model=SettingsOut)
def patch_settings(patch: SettingsPatch, ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    for k, v in patch.model_dump(exclude_unset=True).items():
        setattr(ws, k, v)
    db.commit()
    return ws


# ---- work log ----
@router.get("/entries", response_model=list[EntryOut])
def list_entries(ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    return db.scalars(select(WorkEntry).where(WorkEntry.workspace_id == ws.id).order_by(WorkEntry.created_at.desc()))


@router.post("/entries", response_model=EntryOut, status_code=201)
def add_entry(data: EntryIn, ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    entry = WorkEntry(workspace_id=ws.id, text=data.text.strip(), is_private=data.is_private)
    db.add(entry)
    db.commit()
    return entry


@router.delete("/entries/{id}", status_code=204)
def delete_entry(id: int, ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    db.delete(owned(db, WorkEntry, id, ws))
    db.commit()


# ---- posts ----
@router.get("/posts", response_model=list[PostOut])
def list_posts(ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    return db.scalars(select(Post).where(Post.workspace_id == ws.id).order_by(Post.scheduled_at, Post.id))


@router.patch("/posts/{id}", response_model=PostOut)
def patch_post(id: int, patch: PostPatch, ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    post = owned(db, Post, id, ws)
    if post.status == "posted":
        raise HTTPException(409, "post already published")
    for k, v in patch.model_dump(exclude_unset=True).items():
        setattr(post, k, v)
    db.commit()
    return post


@router.delete("/posts/{id}", status_code=204)
def delete_post(id: int, ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    db.delete(owned(db, Post, id, ws))
    db.commit()


def get_drafter():
    return draft_with_claude  # overridden in tests so they never call the real API


@router.post("/generate", response_model=list[PostOut], status_code=201)
def generate(ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db), drafter=Depends(get_drafter)):
    since = now() - timedelta(days=8)
    entries = db.scalars(select(WorkEntry).where(WorkEntry.workspace_id == ws.id, WorkEntry.created_at >= since)
                         .order_by(WorkEntry.created_at)).all()
    if not entries:
        raise HTTPException(400, "no work log entries in the last week")
    times = next_week_slots(ws.timezone, ws.slots, ws.posts_per_week)
    # one generation per week: a double click must not pay for (and queue) a second batch
    if db.scalar(select(Post.id).where(Post.workspace_id == ws.id, Post.scheduled_at >= times[0],
                                       Post.scheduled_at < times[0] + timedelta(days=7)).limit(1)):
        raise HTTPException(409, "next week already has posts; delete them to regenerate")
    try:
        drafts = drafter([(e.text, e.is_private) for e in entries], ws.posts_per_week, ws.tone)
    except DraftingError as e:
        raise HTTPException(502, str(e))
    posts = [Post(workspace_id=ws.id, scheduled_at=t, project=d.project[:120], hook=d.hook, body=d.body,
                  hashtags=[h.lstrip("#").strip() for h in d.hashtags if h.strip("# ")], image_prompt=d.image_prompt)
             for d, t in zip(drafts, times)]
    db.add_all(posts)
    db.commit()
    return posts


def _transition(db: Session, post: Post, allowed: set[str], to: str) -> Post:
    if post.status not in allowed:
        raise HTTPException(409, f"cannot move a {post.status} post to {to}")
    post.status = to
    db.commit()
    return post


@router.post("/posts/{id}/approve", response_model=PostOut)
def approve(id: int, ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    post = owned(db, Post, id, ws)
    if post.status == "failed":  # retry: give failed platforms fresh attempts; posted ones stay posted
        db.execute(update(PostDelivery).where(PostDelivery.post_id == post.id, PostDelivery.status == "failed")
                   .values(status="pending", attempts=0, error=None))
    return _transition(db, post, {"draft", "failed"}, "queued")


@router.post("/posts/{id}/unapprove", response_model=PostOut)
def unapprove(id: int, ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    return _transition(db, owned(db, Post, id, ws), {"queued"}, "draft")


# ---- connected accounts (read-only until OAuth adapters exist) ----
@router.get("/accounts", response_model=list[AccountOut])
def list_accounts(ws: Workspace = Depends(current_workspace), db: Session = Depends(get_db)):
    have = {a.platform: a for a in db.scalars(select(SocialAccount).where(SocialAccount.workspace_id == ws.id))}
    return [AccountOut(platform=p, connected=p in have, expires_at=have[p].expires_at if p in have else None) for p in PLATFORMS]
