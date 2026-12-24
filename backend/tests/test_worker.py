import base64
import os
from datetime import timedelta

import httpx
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.crypto import decrypt, encrypt
from app.models import Base, Post, PostDelivery, SocialAccount, Workspace, now
from app.publishers import post_text, threads
from app.worker import INTERRUPTED, MAX_ATTEMPTS, publish_due


@pytest.fixture(autouse=True)
def key(monkeypatch):
    monkeypatch.setenv("TOKEN_KEY", base64.b64encode(os.urandom(32)).decode())


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as s:
        ws = Workspace()
        s.add(ws)
        s.flush()
        s.add(SocialAccount(workspace_id=ws.id, platform="threads", external_id="u1", access_token_enc=encrypt("tok")))
        s.add(Post(workspace_id=ws.id, status="queued", scheduled_at=now() - timedelta(minutes=1), hook="H", body="B", hashtags=["a"]))
        s.add(Post(workspace_id=ws.id, status="queued", scheduled_at=now() + timedelta(hours=1), hook="later"))
        s.add(Post(workspace_id=ws.id, status="draft", scheduled_at=now() - timedelta(hours=1), hook="not approved"))
        s.commit()
        yield s


def test_crypto_roundtrip():
    c = encrypt("secret")
    assert c != encrypt("secret") and "secret" not in c  # fresh nonce each time
    assert decrypt(c) == "secret"


def test_publishes_due_post_once(db):
    calls = []
    pub = {"threads": lambda post, acct: calls.append((post.hook, decrypt(acct.access_token_enc), acct.external_id)) or "t-1"}
    assert publish_due(db, publishers=pub) == 1
    assert publish_due(db, publishers=pub) == 0  # second tick sends nothing
    assert calls == [("H", "tok", "u1")]  # only the due, approved post; token decrypted
    statuses = {p.hook: p.status for p in db.scalars(select(Post))}
    assert statuses == {"H": "posted", "later": "queued", "not approved": "draft"}
    assert db.scalar(select(PostDelivery)).external_id == "t-1"


def test_retries_then_fails(db):
    def boom(*a):
        raise RuntimeError("Threads create 500: oops")
    for i in range(MAX_ATTEMPTS):
        assert db.scalar(select(Post).where(Post.hook == "H")).status == "queued"
        publish_due(db, publishers={"threads": boom})
    d = db.scalar(select(PostDelivery))
    assert (d.status, d.attempts, d.error) == ("failed", MAX_ATTEMPTS, "Threads create 500: oops")
    assert db.scalar(select(Post).where(Post.hook == "H")).status == "failed"
    assert publish_due(db, publishers={"threads": lambda *a: "x"}) == 0  # failed posts aren't picked up again


def test_crash_mid_send_is_not_retried(db):
    post = db.scalar(select(Post).where(Post.hook == "H"))
    db.add(PostDelivery(post_id=post.id, platform="threads", status="sending", attempts=1))
    db.commit()
    assert publish_due(db, publishers={"threads": lambda *a: "dup"}) == 0  # might be live already: never resend
    d = db.scalar(select(PostDelivery))
    assert (d.status, d.error) == ("failed", INTERRUPTED)
    assert post.status == "failed"


def test_no_connected_account_fails_post(db):
    db.query(SocialAccount).delete()
    db.commit()
    assert publish_due(db) == 0
    assert db.scalar(select(Post).where(Post.hook == "H")).status == "failed"


def test_threads_adapter():
    seen = []

    def handler(req: httpx.Request):
        seen.append((req.url.path, dict(httpx.QueryParams(req.content.decode())), str(req.url.query)))
        return httpx.Response(200, json={"id": "c9"} if req.url.path.endswith("/threads") else {"id": "p9"})
    post = Post(hook="Hook", body="x" * 600, hashtags=["dev"], image_url="")
    assert threads(post, "tok", "u1", httpx.Client(transport=httpx.MockTransport(handler))) == "p9"
    (p1, f1, q1), (p2, f2, _) = seen
    assert p1 == "/v1.0/u1/threads" and f1["media_type"] == "TEXT" and len(f1["text"]) == 500
    assert "tok" not in q1  # token in the body, not the URL
    assert p2 == "/v1.0/u1/threads_publish" and f2["creation_id"] == "c9"
    assert post_text(Post(hook="H", body="B", hashtags=["a", "b"]), 500) == "H\n\nB\n\n#a #b"


def test_threads_adapter_error():
    client = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(400, text='{"error":"bad token"}')))
    with pytest.raises(RuntimeError, match="Threads create 400"):
        threads(Post(hook="H", body="", hashtags=[], image_url=""), "tok", "u1", client)


def test_reapprove_failed_post_retries(db):
    from app.routes import approve
    def down(*a):
        raise RuntimeError("down")
    for _ in range(MAX_ATTEMPTS):
        publish_due(db, publishers={"threads": down})
    post = db.scalar(select(Post).where(Post.hook == "H"))
    assert post.status == "failed"
    approve(post.id, db.get(Workspace, post.workspace_id), db)
    db.expire_all()
    assert publish_due(db, publishers={"threads": lambda *a: "ok"}) == 1
    assert db.scalar(select(Post).where(Post.hook == "H")).status == "posted"


def test_x_refreshes_and_posts(monkeypatch):
    from app.publishers import x
    monkeypatch.setenv("X_CLIENT_ID", "cid")
    monkeypatch.setenv("X_CLIENT_SECRET", "sec")
    seen = []

    def handler(req: httpx.Request):
        seen.append((req.url.path, req.headers.get("authorization", ""), req.content.decode()))
        if req.url.path == "/2/oauth2/token":
            return httpx.Response(200, json={"access_token": "new-acc", "refresh_token": "new-ref", "expires_in": 7200})
        return httpx.Response(201, json={"data": {"id": "x9"}})
    client = httpx.Client(transport=httpx.MockTransport(handler))
    acct = SocialAccount(platform="x", external_id="u", access_token_enc=encrypt("old-acc"),
                         refresh_token_enc=encrypt("old-ref"), expires_at=now() - timedelta(minutes=1))
    assert x(Post(hook="H" * 300, body="", hashtags=[]), acct, client) == "x9"
    (p1, a1, f1), (p2, a2, b2) = seen
    assert p1 == "/2/oauth2/token" and a1.startswith("Basic ") and "refresh_token=old-ref" in f1
    assert p2 == "/2/tweets" and a2 == "Bearer new-acc" and len(__import__("json").loads(b2)["text"]) == 280
    assert decrypt(acct.refresh_token_enc) == "new-ref"  # rotated token kept

    seen.clear()  # still fresh: no refresh call
    assert x(Post(hook="H", body="", hashtags=[]), acct, client) == "x9"
    assert [s[0] for s in seen] == ["/2/tweets"] and seen[0][1] == "Bearer new-acc"


def test_pkce():
    import hashlib
    from app.connect import pkce
    v, c = pkce()
    assert 43 <= len(v) <= 128 and "=" not in c
    assert base64.urlsafe_b64decode(c + "=") == hashlib.sha256(v.encode()).digest()


# ---- Sunday autopilot ----
from datetime import datetime, timezone

from app.drafting import Draft, DraftingError
from app.models import WorkEntry
from app import worker


def test_autopilot_drafts_once_on_its_day(db):
    worker._draft_failed_at.clear()
    ws = db.scalar(select(Workspace))
    ws.automation_on, ws.gen_day, ws.gen_hour, ws.posts_per_week, ws.timezone = True, 6, 18, 2, "Asia/Karachi"
    db.add(WorkEntry(workspace_id=ws.id, text="Shipped dark mode"))
    db.commit()
    calls = []
    drafter = lambda e, n, t: calls.append(e) or [Draft(project="P", hook=f"h{i}", body="b", hashtags=["x"], image_prompt="") for i in range(n)]
    sun_5pm = datetime(2026, 12, 27, 12, tzinfo=timezone.utc)  # 17:00 in Karachi: too early
    assert worker.draft_due(db, at=sun_5pm, drafter=drafter) == 0
    sun_6pm = sun_5pm + timedelta(hours=1)
    assert worker.draft_due(db, at=sun_6pm, drafter=drafter) == 2
    assert worker.draft_due(db, at=sun_6pm + timedelta(minutes=1), drafter=drafter) == 0  # week taken
    assert len(calls) == 1
    new = db.scalars(select(Post).where(Post.hook.in_(["h0", "h1"]))).all()
    assert {p.status for p in new} == {"draft"}  # still needs approval
    ws.automation_on = False
    db.commit()
    assert worker.draft_due(db, at=sun_6pm + timedelta(days=7), drafter=drafter) == 0


def test_autopilot_failure_waits_an_hour(db):
    worker._draft_failed_at.clear()
    ws = db.scalar(select(Workspace))
    ws.automation_on, ws.gen_day, ws.gen_hour = True, 6, 0
    db.add(WorkEntry(workspace_id=ws.id, text="x"))
    db.commit()
    calls = []
    def broken(*a):
        calls.append(1)
        raise DraftingError("rate limit")
    sun = datetime(2026, 12, 27, 9, tzinfo=timezone.utc)
    worker.draft_due(db, at=sun, drafter=broken)
    worker.draft_due(db, at=sun + timedelta(minutes=30), drafter=broken)
    worker.draft_due(db, at=sun + timedelta(minutes=61), drafter=broken)
    assert len(calls) == 2


def test_error_reason_is_readable():
    from app.publishers import _check
    for body, want in [('{"detail":"credits depleted","billing_url":"x"}', "X post 402: credits depleted"),
                       ('{"error":{"message":"Invalid token","code":190}}', "X post 402: Invalid token"),
                       ("<html>gateway</html>", "X post 402: <html>gateway</html>")]:
        with pytest.raises(RuntimeError) as e:
            _check(httpx.Response(402, text=body), "X post")
        assert str(e.value) == want
