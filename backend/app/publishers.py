"""Platform adapters. Each takes a post plus its SocialAccount and returns the platform's post id.

They raise on any failure; the worker records the error and decides about retries.
An adapter may refresh and save the account's tokens (X does, its access tokens last 2 hours).
"""
import os
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy.orm import object_session

from .crypto import decrypt, encrypt
from .models import Post, SocialAccount, now

THREADS = "https://graph.threads.net/v1.0"
X_API = "https://api.x.com/2"
X_AUTHORIZE = "https://x.com/i/oauth2/authorize"
X_SCOPES = "tweet.read tweet.write users.read offline.access"  # offline.access = refresh token
X_REDIRECT = "http://localhost:8000/auth/x/callback"  # must match the X app's settings exactly


def post_text(post: Post, limit: int) -> str:
    text = "\n\n".join(x for x in (post.hook, post.body, " ".join(f"#{h}" for h in post.hashtags)) if x)
    return text if len(text) <= limit else text[: limit - 1] + "…"  # hashtags go first, they're last


def _check(r: httpx.Response, what: str) -> dict:
    if r.is_error:
        raise RuntimeError(f"{what} {r.status_code}: {_reason(r)}")
    return r.json()


def _reason(r: httpx.Response) -> str:
    """The human part of an API error (X: detail, Meta: error.message); the raw body if there is none."""
    try:
        j = r.json()
        err = j.get("error")
        msg = j.get("detail") or j.get("title") or (err.get("message") if isinstance(err, dict) else err)
    except (ValueError, AttributeError):
        msg = None
    return str(msg) if msg else r.text[:500]


# ---- Threads ----
def threads_me(token: str, client: httpx.Client | None = None) -> dict:
    """Verify a token and get the account's id and username."""
    c = client or httpx.Client(timeout=30)
    return _check(c.get(f"{THREADS}/me", params={"fields": "id,username", "access_token": token}), "Threads me")


def threads(post: Post, token: str, user_id: str, client: httpx.Client | None = None) -> str:
    c = client or httpx.Client(timeout=30)
    # token goes in the form body, not the URL, so it stays out of proxy and server logs
    data = {"access_token": token, "text": post_text(post, 500), "media_type": "TEXT"}
    if post.image_url:
        # shortcut: Meta suggests waiting ~30 s before publishing an image container; poll its status once images exist
        data |= {"media_type": "IMAGE", "image_url": post.image_url}
    container = _check(c.post(f"{THREADS}/{user_id}/threads", data=data), "Threads create")
    done = _check(c.post(f"{THREADS}/{user_id}/threads_publish",
                         data={"access_token": token, "creation_id": container["id"]}), "Threads publish")
    return done["id"]


# ---- X (OAuth 2.0 user context; OAuth 1.0a isn't offered to apps made after Dec 1, 2026) ----
def x_client_creds() -> tuple[str, str]:
    cid, secret = os.environ.get("X_CLIENT_ID"), os.environ.get("X_CLIENT_SECRET")
    if not (cid and secret):
        raise RuntimeError("X_CLIENT_ID and X_CLIENT_SECRET missing from backend/.env (X developer console -> your app)")
    return cid, secret


def x_token(form: dict, client: httpx.Client | None = None) -> dict:
    """Code exchange or refresh. Returns access_token, refresh_token, expires_in."""
    c = client or httpx.Client(timeout=30)
    return _check(c.post(f"{X_API}/oauth2/token", data=form, auth=x_client_creds()), "X token")


def x_me(access_token: str, client: httpx.Client | None = None) -> dict:
    c = client or httpx.Client(timeout=30)
    return _check(c.get(f"{X_API}/users/me", headers={"Authorization": f"Bearer {access_token}"}), "X me")["data"]


def save_x_tokens(acct: SocialAccount, tok: dict) -> None:
    acct.access_token_enc = encrypt(tok["access_token"])
    acct.refresh_token_enc = encrypt(tok["refresh_token"])
    acct.expires_at = now() + timedelta(seconds=int(tok.get("expires_in", 7200)))


def _x_access(acct: SocialAccount, client: httpx.Client) -> str:
    exp = acct.expires_at and (acct.expires_at if acct.expires_at.tzinfo else acct.expires_at.replace(tzinfo=timezone.utc))
    if exp and exp > now() + timedelta(minutes=5):
        return decrypt(acct.access_token_enc)
    tok = x_token({"grant_type": "refresh_token", "refresh_token": decrypt(acct.refresh_token_enc)}, client)
    save_x_tokens(acct, tok)
    if s := object_session(acct):
        s.commit()  # X rotates refresh tokens: lose the new one and the account must be reconnected
    return tok["access_token"]


def x(post: Post, acct: SocialAccount, client: httpx.Client | None = None) -> str:
    c = client or httpx.Client(timeout=30)
    token = _x_access(acct, c)
    r = c.post(f"{X_API}/tweets", json={"text": post_text(post, 280)}, headers={"Authorization": f"Bearer {token}"})
    return _check(r, "X post")["data"]["id"]


PUBLISHERS = {
    "threads": lambda post, acct: threads(post, decrypt(acct.access_token_enc), acct.external_id),
    "x": x,
}
