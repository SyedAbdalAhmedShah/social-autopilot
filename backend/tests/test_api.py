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
