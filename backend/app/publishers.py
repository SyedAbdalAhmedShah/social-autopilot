"""Platform adapters. Each takes a post plus the account's decrypted token and returns the platform's post id.

They raise on any failure; the worker records the error and decides about retries.
"""
import httpx

from .models import Post

THREADS = "https://graph.threads.net/v1.0"


def post_text(post: Post, limit: int) -> str:
    text = "\n\n".join(x for x in (post.hook, post.body, " ".join(f"#{h}" for h in post.hashtags)) if x)
    return text if len(text) <= limit else text[: limit - 1] + "…"  # hashtags go first, they're last


def _check(r: httpx.Response, step: str) -> dict:
    if r.is_error:
        raise RuntimeError(f"Threads {step} {r.status_code}: {r.text[:500]}")
    return r.json()


def threads_me(token: str, client: httpx.Client | None = None) -> dict:
    """Verify a token and get the account's id and username."""
    c = client or httpx.Client(timeout=30)
    return _check(c.get(f"{THREADS}/me", params={"fields": "id,username", "access_token": token}), "me")


def threads(post: Post, token: str, user_id: str, client: httpx.Client | None = None) -> str:
    c = client or httpx.Client(timeout=30)
    # token goes in the form body, not the URL, so it stays out of proxy and server logs
    data = {"access_token": token, "text": post_text(post, 500), "media_type": "TEXT"}
    if post.image_url:
        # shortcut: Meta suggests waiting ~30 s before publishing an image container; poll its status once images exist
        data |= {"media_type": "IMAGE", "image_url": post.image_url}
    container = _check(c.post(f"{THREADS}/{user_id}/threads", data=data), "create")
    done = _check(c.post(f"{THREADS}/{user_id}/threads_publish",
                         data={"access_token": token, "creation_id": container["id"]}), "publish")
    return done["id"]


PUBLISHERS = {"threads": threads}  # x, linkedin, instagram come next
