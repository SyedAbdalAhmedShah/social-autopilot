# Social Autopilot: Plan

## 1. Vision
Phase A: personal tool. Every Sunday it drafts ~12 posts from my work log, I approve them, and they publish daily to Instagram, X, Threads and LinkedIn.
Phase B: product. Same flow for other freelancers and builders, as a multi-user web app.

## 2. Phases

| Phase | Goal | Done when |
|---|---|---|
| 0 (done) | Prototype: work log, drafts, queue, automation, simulated publishing | Runs locally |
| 1 | Personal v1: real posting + real images, deployed 24/7 | I post a full week hands-off |
| 2 | Hardening: retries, token refresh, analytics, backups | 4 weeks with no missed posts |
| 3 | Multi-user MVP: auth, per-user accounts and OAuth, billing | 5 beta users onboarded |
| 4 | Launch: landing page, onboarding, support, compliance | Public paid launch |

## 3. Technical requirements

### 3.1 Platform APIs (the main risk)
| Platform | API | Needs | Gotchas |
|---|---|---|---|
| X | v2 `POST /2/tweets`, OAuth 2.0 user token | Developer app, write access | Paid tier needed for useful volume; 280 chars; media upload is a separate call |
| Threads | Threads API (container, then publish) | Meta app, `threads_basic` + `threads_content_publish` | 500 chars; image must be a public URL; tokens expire (60 days, refreshable) |
| Instagram | Instagram Graph API (container, then publish) | Business/Creator account linked to a Facebook Page; Meta app review for production | Image required; JPEG/PNG at a public URL; 100 API posts per 24 h |
| LinkedIn | Posts API (`/rest/posts`) | LinkedIn app with "Share on LinkedIn"; company pages need Marketing Developer Platform approval | Images need register-upload flow; 60-day tokens |

Each platform needs its own adapter with: OAuth connect, token refresh, text and image formatting rules, and error mapping.
**Meta app review and LinkedIn/X approvals take days to weeks. Start them first.**

### 3.2 Content pipeline
- Inputs: manual work log (v1), GitHub commits (built), later Upwork, Google Drive and Notion.
- Drafting: Claude API (`claude-sonnet-5-5`) with structured JSON output: hook, description, hashtags, image prompt.
- Privacy rule: client names redacted by default, with a per-project "public" flag.
- Per-platform rewriting: one idea, four formats (short for X, long for LinkedIn, caption for Instagram).
- Images: generate (Higgsfield or another image API) or render branded cards (HTML to PNG), then store in object storage (S3/R2) for public URLs.
- Human approval is mandatory before anything is queued.

### 3.3 Architecture (Phase 1 to 2)
- Backend: Node.js (TypeScript), a Postgres database (replacing the JSON file), and a job queue (BullMQ + Redis, or pg-boss) for scheduled publishing with retries and idempotency keys.
- Frontend: React/Next.js dashboard (Posts, Queue, Automation, Calendar view).
- Storage: Cloudflare R2 or S3 for images.
- Secrets: OAuth tokens encrypted at rest (AES-GCM, key in secrets manager). Never in the repo.
- Hosting: one small always-on service (Fly.io, Railway or Render) plus managed Postgres.
- Observability: structured logs, failure alerts (email or Telegram), a dead-letter view in the UI.

### 3.4 Data model (multi-user ready from day 1)
`users`, `workspaces`, `social_accounts` (platform, encrypted tokens, expiry), `work_entries`, `posts` (status, scheduled_at, per-platform content), `post_deliveries` (platform, status, external_id, error, attempts), `media`, `settings`, `audit_log`.

### 3.5 Reliability rules
- Publishing is idempotent: never double-post after a retry.
- Exponential backoff, max 3 attempts, then alert and mark failed.
- Token-expiry warnings 7 days ahead.
- Timezone stored per workspace; schedule in UTC.
- Rate-limit aware per platform.

## 4. Product path (Phase 3 to 4)
- **Target user:** freelancers, indie hackers and agencies who "build in public" but never write the posts.
- **Core pitch:** "Your week of work becomes a week of posts. You approve in 10 minutes on Sunday."
- **Must-haves:** sign-up/login, connect-accounts wizard, work-log sources, draft review, calendar, per-platform preview, analytics basics.
- **Pricing idea:** free (1 platform, 4 posts/week), Pro $15 to $25/month (all platforms, 12+ posts, images), Agency (multiple workspaces).
- **Billing:** Stripe. **Auth:** Clerk/Auth.js with OAuth sign-in.
- **Compliance:** privacy policy, data deletion, token revocation, honest disclosure of AI-generated content where platforms require it, Meta/LinkedIn/X developer policy adherence (no spam, no fake engagement, no auto-follow).
- **Costs per user:** Claude tokens (small), image generation (the main cost), storage, X API tier. Model these before setting prices.

## 5. Risks
1. API approval delays or rejection (Meta app review is the usual blocker).
2. X API pricing may not fit a low-priced plan.
3. Platform policy changes break adapters. Keep adapters isolated and tested.
4. AI posts that sound generic. Mitigate with a voice profile and mandatory review.
5. Leaking client information. Mitigate with redaction defaults and review.

## 6. Next 2 weeks
1. Register developer apps: Meta (Instagram + Threads), LinkedIn, X. Start Meta app review.
2. Migrate the JSON store to Postgres; set up the queue.
3. Build the X adapter first (simplest), then Threads, LinkedIn, Instagram.
4. Add image rendering and public storage.
5. Deploy and run my own week end to end.

## 7. Open decisions
- Which stack to commit to for the product (current prototype is dependency-free Node).
- Image approach: AI-generated vs branded template cards.
- Whether LinkedIn posts are to a personal profile or a company page.
- Free tier or paid-only at launch.

---
## 8. Chosen stack (FastAPI route)

| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js (React, TypeScript) + Tailwind + shadcn/ui | Fast dashboard, calendar/editor components, easy Vercel deploy |
| Backend API | FastAPI (Python 3.12) + Pydantic | Typed, auto docs, best AI/SDK support |
| Database | PostgreSQL (SQLAlchemy 2 + Alembic) | Multi-user ready; SQLite for local dev only |
| Jobs / scheduler | ARQ (or Celery) + Redis | Sunday generation, timed publishing, retries |
| Auth | Clerk (or Auth.js) | Login/OAuth without building it; FastAPI verifies the JWT |
| AI drafting | Anthropic API | Hooks, descriptions, hashtags, per-platform rewrites |
| Images | Branded HTML card -> PNG (Playwright) + optional AI image API | Public URL needed for Instagram/Threads |
| File storage | Cloudflare R2 (or S3) | Public image links |
| Payments (Phase 3) | Stripe | Subscriptions |
| Hosting | Frontend: Vercel. Backend + worker: Railway/Render/Fly.io. DB: Neon/Supabase Postgres. Redis: Upstash | Low cost, simple deploy |
| Ops | GitHub + Actions (CI), Sentry (errors), Resend (email alerts), Doppler/host secrets | |
| Also needed | Domain + DNS, privacy policy and terms, developer apps (Meta, LinkedIn, X) with OAuth redirect URLs, token encryption key | |

## 9. Build order
1. Developer apps + Meta review (start now, runs in parallel).
2. FastAPI skeleton, Postgres models, Alembic.
3. Port work log, drafts, queue and automation endpoints from the prototype.
4. Worker: Sunday generation + scheduled publishing with retries.
5. Platform adapters: X, Threads, LinkedIn, Instagram.
6. Image rendering + R2 storage.
7. Next.js dashboard (Work log, Posts, Queue, Automation, Calendar).
8. Deploy, run my own week.
9. Add Clerk multi-user, Stripe, landing page.
