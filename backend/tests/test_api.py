import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_db
from app.main import app
from app.models import Base, Post, Workspace


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(engine, expire_on_commit=False)

    def db():
        with Session() as s:
            yield s

    app.dependency_overrides[get_db] = db
    with Session() as s:  # seed a draft post in the default workspace
        ws = Workspace()
        s.add(ws)
        s.flush()
        s.add(Post(workspace_id=ws.id, hook="Shipped dark mode", hashtags=["flutter"]))
        s.commit()
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_entries_crud(client):
    r = client.post("/api/entries", json={"text": "  Fixed a checkout bug  "})
    assert r.status_code == 201 and r.json()["text"] == "Fixed a checkout bug" and r.json()["isPrivate"] is True
    assert len(client.get("/api/entries").json()) == 1
    assert client.delete(f"/api/entries/{r.json()['id']}").status_code == 204
    assert client.get("/api/entries").json() == []
    assert client.post("/api/entries", json={"text": ""}).status_code == 422


def test_post_lifecycle(client):
    pid = client.get("/api/posts").json()[0]["id"]
    assert client.patch(f"/api/posts/{pid}", json={"hook": "New hook", "platforms": ["x"]}).json()["platforms"] == ["x"]
    assert client.patch(f"/api/posts/{pid}", json={"platforms": ["myspace"]}).status_code == 422
    assert client.post(f"/api/posts/{pid}/approve").json()["status"] == "queued"
    assert client.post(f"/api/posts/{pid}/approve").status_code == 409  # already queued
    assert client.post(f"/api/posts/{pid}/unapprove").json()["status"] == "draft"
    assert client.get("/api/posts/999").status_code in (404, 405)
    assert client.post("/api/posts/999/approve").status_code == 404


def test_settings_and_accounts(client):
    s = client.patch("/api/settings", json={"slots": ["08:30"], "postsPerWeek": 7}).json()
    assert s["slots"] == ["08:30"] and s["postsPerWeek"] == 7 and s["genDay"] == 6
    assert client.patch("/api/settings", json={"slots": ["25:00"]}).status_code == 422
    accts = client.get("/api/accounts").json()
    assert [a["platform"] for a in accts] == ["instagram", "x", "threads", "linkedin"]
    assert not any(a["connected"] for a in accts)


# ---- generation (fake drafter: tests never call the real Claude API) ----
from datetime import date, datetime, timezone

from app.drafting import Draft, DraftingError, build_prompt, next_week_slots
from app.routes import get_drafter


def fake_drafter(calls):
    def drafter(entries, count, tone):
        calls.append(entries)
        return [Draft(project="App", hook=f"Hook {i}", body="Body", hashtags=["#flutter", " ", "dev"], image_prompt="laptop")
                for i in range(count + 3)]  # more than asked: endpoint must cap
    return drafter


def test_generate(client):
    calls = []
    app.dependency_overrides[get_drafter] = lambda: fake_drafter(calls)
    assert client.post("/api/generate").status_code == 400  # empty work log
    client.post("/api/entries", json={"text": "Fixed Acme's checkout", "isPrivate": True})
    client.patch("/api/settings", json={"postsPerWeek": 4, "slots": ["09:00", "17:00"], "timezone": "Asia/Karachi"})
    r = client.post("/api/generate")
    assert r.status_code == 201, r.text
    posts = r.json()
    assert len(posts) == 4 and calls[0] == [("Fixed Acme's checkout", True)]
    assert posts[0]["hashtags"] == ["flutter", "dev"] and posts[0]["status"] == "draft"
    first = datetime.fromisoformat(posts[0]["scheduledAt"].replace("Z", "+00:00"))
    assert first.utcoffset() is not None  # JSON must carry the zone, or browsers shift it to local time
    assert first.hour == 4 and first.minute == 0  # 09:00 Karachi (UTC+5) == 04:00 UTC
    assert client.post("/api/generate").status_code == 409  # same week twice
    assert len(calls) == 1  # and Claude was not called again


def test_generate_drafting_failure(client):
    def broken(entries, count, tone):
        raise DraftingError("Claude API key missing or invalid")
    app.dependency_overrides[get_drafter] = lambda: broken
    client.post("/api/entries", json={"text": "Shipped dark mode"})
    r = client.post("/api/generate")
    assert r.status_code == 502 and "key" in r.json()["detail"]
    assert client.patch("/api/settings", json={"timezone": "Mars/Base"}).status_code == 422


def test_slots_and_prompt():
    # Thursday 2026-12-24 -> next Monday 2026-12-28; 3 posts over 2 daily slots
    t = next_week_slots("UTC", ["09:00", "17:00"], 3, today=date(2026, 12, 24))
    assert [x.isoformat() for x in t] == ["2026-12-28T09:00:00+00:00", "2026-12-28T17:00:00+00:00", "2026-12-29T09:00:00+00:00"]
    assert next_week_slots("UTC", ["09:00"], 1, today=date(2026, 12, 28))[0].day == 4  # on a Monday: the following one
    p = build_prompt([("Acme checkout", True), ("Dark mode", False)], 2, "calm")
    assert "- [private] Acme checkout" in p and "- Dark mode" in p and "exactly 2" in p


def test_failures_and_expiry_are_visible(client):
    from datetime import timedelta
    from app.models import PostDelivery, SocialAccount, now
    s = next(app.dependency_overrides[get_db]())
    post = s.query(Post).first()
    post.status = "failed"
    s.add(PostDelivery(post_id=post.id, platform="x", status="failed", error="X post 402: credits depleted", attempts=3))
    s.add(SocialAccount(workspace_id=post.workspace_id, platform="threads", access_token_enc="c", expires_at=now() + timedelta(days=5)))
    s.add(SocialAccount(workspace_id=post.workspace_id, platform="x", access_token_enc="c", refresh_token_enc="r", expires_at=now()))
    s.commit()
    p = client.get("/api/posts").json()[0]
    assert p["deliveries"] == [{"platform": "x", "status": "failed", "error": "X post 402: credits depleted", "attempts": 3}]
    accts = {a["platform"]: a for a in client.get("/api/accounts").json()}
    assert accts["threads"]["expiresAt"] and accts["x"]["expiresAt"] is None  # X refreshes itself
    retried = client.post(f"/api/posts/{post.id}/approve").json()  # Retry button
    assert retried["status"] == "queued" and retried["deliveries"][0]["status"] == "pending"
    assert client.delete(f"/api/posts/{post.id}").status_code == 204  # deliveries go with it
