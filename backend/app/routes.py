from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from .db import get_db
from .drafting import DraftingError, NothingToDraft, WeekTaken, draft_with_claude, generate_week
from .models import PLATFORMS, Post, PostDelivery, SocialAccount, WorkEntry, Workspace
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
    try:
        return generate_week(db, ws, drafter)
    except NothingToDraft as e:
        raise HTTPException(400, str(e))
    except WeekTaken as e:
        raise HTTPException(409, str(e))
    except DraftingError as e:
        raise HTTPException(502, str(e))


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
    # tokens with a refresh token renew themselves (X), so only the others can expire on the user
    return [AccountOut(platform=p, connected=p in have,
                       expires_at=have[p].expires_at if p in have and not have[p].refresh_token_enc else None) for p in PLATFORMS]
