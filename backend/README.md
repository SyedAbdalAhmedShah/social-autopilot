# Sunday backend (FastAPI)

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/alembic upgrade head          # creates dev.db (SQLite)
.venv/bin/uvicorn app.main:app --reload # http://localhost:8000/docs
.venv/bin/pytest -q
```

- `app/models.py`: tables (users, workspaces + settings, social_accounts, work_entries, posts, post_deliveries)
- `app/routes.py`: `/api/settings`, `/api/entries`, `/api/posts` (+ `/approve`, `/unapprove`), `/api/accounts`
- JSON is camelCase for the frontend. Change a model, then: `alembic revision --autogenerate -m "..."`
- Not yet: auth (single default workspace), AI generation, worker/publishing, OAuth, images.
