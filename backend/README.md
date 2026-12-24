# Sunday backend (FastAPI)

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/alembic upgrade head          # creates dev.db (SQLite)
.venv/bin/uvicorn app.main:app --reload # http://localhost:8000/docs
.venv/bin/python -m app.worker         # publishes approved posts when due (checks every 60 s)
.venv/bin/python -m app.connect threads # paste a Threads token (hidden), stored encrypted
.venv/bin/pytest -q
```

`.env` needs `ANTHROPIC_API_KEY` (drafting) and `TOKEN_KEY` (encrypts account tokens; changing it means reconnecting accounts).

- `app/models.py`: tables (users, workspaces + settings, social_accounts, work_entries, posts, post_deliveries)
- `app/routes.py`: `/api/settings`, `/api/entries`, `/api/posts` (+ `/approve`, `/unapprove`), `/api/generate`, `/api/accounts`
- `app/worker.py` + `app/publishers.py`: timed publishing, one `post_deliveries` row per platform so nothing posts twice
- JSON is camelCase for the frontend. Change a model, then: `alembic revision --autogenerate -m "..."`
- Not yet: auth (single default workspace), OAuth buttons, X/LinkedIn/Instagram adapters, images, automatic Sunday generation.
