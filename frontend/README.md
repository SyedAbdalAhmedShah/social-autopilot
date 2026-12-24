# Sunday frontend (Next.js)

The website built from the `design/` mockups: landing page, sign-up flow and the app
(This week, Work log, Review, Calendar, Settings). Dark theme, responsive down to phones.

## Run
```bash
npm install
npm run dev      # http://localhost:3000
```

## Routes
- `/` landing, `/signup` onboarding
- `/app` home, `/app/log`, `/app/review`, `/app/calendar`, `/app/settings`

## Notes
- All data is mock data in `lib/data.ts`, kept in the browser (localStorage) by `lib/store.tsx`.
  Approving posts, editing text, adding log entries and connecting accounts all work locally.
- Not wired yet: real login, AI drafting, image generation and posting. That comes with the FastAPI backend.
