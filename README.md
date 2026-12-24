# Sunday Autopilot

Turns a week of work into a week of social posts. You log what you did, Sunday drafts ~12 posts
(hook, story, image, hashtags), you approve them, and they post to Instagram, X, Threads and LinkedIn.

## Layout
- `PLAN.md`: product plan, stack and build order
- `design/`: UI screens (dark theme): home, work log, review, calendar, settings, landing, onboarding, mobile.
  Source files are `.dc.html` canvas pages. Live design: https://claude.ai/artifact/UQEWwYqUNqFapTeJT37qru
- `prototype/`: dependency-free Node prototype (run: `cd prototype && node server.js`)
- `backend/`: FastAPI service (next)
- `frontend/`: Next.js website built from the designs (run: `cd frontend && npm install && npm run dev`)

## Pending setup
- Meta app "Sunday Autopilot" exists; still to do: generate the Threads token and user ID,
  then Instagram, LinkedIn and X developer apps. Keep tokens in `.env`, never in git.
