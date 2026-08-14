# Portfolio Admin

A multi-tenant portfolio platform. Sign in with GitHub, manage your portfolio content from an admin dashboard, generate an API key, and serve that content to any frontend through a single public endpoint.

The portfolio site you build stays dumb — it fetches everything from `GET /api/public` and re-renders. Update content in the dashboard, the live site follows.

Repository: [prem-raichura/Portfolio.admin](https://github.com/prem-raichura/Portfolio.admin)

---

## Contents

- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Docker](#docker)
- [API reference](#api-reference)
- [Consuming the public API](#consuming-the-public-api)
- [Authentication](#authentication)
- [Data model](#data-model)
- [Background jobs](#background-jobs)
- [Deployment](#deployment)

---

## How it works

```text
                  ┌──────────────────────┐
                  │  Admin dashboard     │   React SPA
                  │  (client/)           │   GitHub OAuth login
                  └──────────┬───────────┘
                             │  JWT (Bearer) + HttpOnly refresh cookie
                             ▼
                  ┌──────────────────────┐
                  │  API (server/)       │   Express + Prisma
                  │                      │
                  │  PostgreSQL ── Redis │   cache · queues · rate limits
                  │  Cloudinary          │   images + resume
                  └──────────┬───────────┘
                             │  x-api-key
                             ▼
                  ┌──────────────────────┐
                  │  Your portfolio site │   any framework
                  │  GET /api/public     │
                  └──────────────────────┘
```

Each user owns their own projects, experience, certificates, contacts, API keys, logs and analytics. Nothing crosses tenant boundaries — every query is scoped by `user_id`.

### Feature summary

| Area | What it does |
|---|---|
| **Content** | Projects, experience, certificates, profile (bio, headline, skills, links, avatar, resume) |
| **Public API** | One `GET /api/public` endpoint returning the whole portfolio, keyed by API key |
| **API keys** | Create, regenerate, activate/deactivate, expire, soft-delete |
| **GitHub import** | Connect GitHub, browse repos, import one straight into a project |
| **Analytics** | Portfolio visits, unique visitors, GitHub/demo/project clicks, resume downloads, contact submissions, device/browser/OS/country breakdown |
| **Contacts** | Read-only inbox for contact-form messages (see [Known gaps](#known-gaps)) |
| **Bin** | Soft delete with restore; permanently purged after 30 days |
| **Logs** | Per-request audit trail (route, method, status, IP, response time) |
| **Avatar editor** | In-browser crop, rotate, flip, filters, and background removal before upload |

---

## Tech stack

**Server**

| | |
|---|---|
| Runtime | Node.js (ESM) |
| Framework | Express 5 |
| Database | PostgreSQL via Prisma 6 |
| Cache / queues | Redis (`redis` client) + BullMQ (`ioredis`) |
| Auth | JWT access + rotating refresh tokens |
| Uploads | Cloudinary (Multer memory storage) |
| Hardening | Helmet, CORS allowlist, HPP, compression, Redis-backed rate limiting |

**Client**

| | |
|---|---|
| Framework | React 19 |
| Build | Vite 8 + TypeScript |
| Styling | Tailwind CSS 3, `next-themes` for dark mode |
| Routing | React Router 7 |
| HTTP | Axios with a refresh-token interceptor |
| Charts | Recharts |
| Image tools | `react-easy-crop`, `@imgly/background-removal` |

---

## Repository layout

```text
.
├── client/                     React admin dashboard
│   └── src/
│       ├── app/                bootstrap, providers, routes
│       ├── features/           one folder per domain
│       │   └── <domain>/
│       │       ├── pages/
│       │       ├── components/
│       │       └── services/   axios calls for that domain
│       ├── layouts/            dashboard shell
│       └── shared/             cross-feature UI, lib, hooks
│
└── server/                     Express API
    ├── prisma/                 schema + migrations
    ├── scripts/                dev seed scripts
    └── src/
        ├── config/             db, redis, queue, cloudinary, multer, security
        ├── features/           one folder per domain
        │   └── <domain>/
        │       ├── <domain>.routes.js
        │       └── <domain>.controller.js
        ├── jobs/               BullMQ queues + workers
        ├── shared/middleware/  auth, gateway, rate limiting
        ├── utils/
        └── app.js
```

Both sides use the same convention: a feature owns its routes, its UI, and its data access. Anything shared across features lives in `shared/`.

The client has path aliases configured in `tsconfig.app.json` and `vite.config.ts`:

```text
@app/*  @features/*  @layouts/*  @shared/*
```

---

## Getting started

### Prerequisites

- Node.js 20+
- PostgreSQL 17
- Redis 7
- A [GitHub OAuth App](https://github.com/settings/developers)
- A [Cloudinary](https://cloudinary.com) account

### GitHub OAuth App

Create one and set the callback URL to:

```text
http://localhost:8000/api/auth/github/callback
```

The callback is derived from `SERVER_URL` at runtime, so it must match exactly what you register.

### Server

```bash
cd server
npm install

# create server/.env — see Environment variables below

npx prisma generate
npx prisma migrate deploy

npm run dev               # http://localhost:8000
```

### Client

```bash
cd client
npm install

echo "VITE_API_URL=http://localhost:8000" > .env

npm run dev               # http://localhost:5173
```

### Scripts

| Location | Command | Purpose |
|---|---|---|
| `server/` | `npm run dev` | Nodemon, watches `src/` |
| `server/` | `npm start` | Plain node |
| `server/` | `npm run build` | `prisma generate` then start |
| `client/` | `npm run dev` | Vite dev server |
| `client/` | `npm run build` | Typecheck then production build |
| `client/` | `npm run lint` | ESLint |
| `client/` | `npm run preview` | Serve the built bundle |

Optional dev seeds:

```bash
node server/scripts/seedDummyDashboard.mjs
node server/scripts/seedDummyContacts.mjs
```

---

## Environment variables

### `server/.env`

| Variable | Required | Default | Notes |
|---|:---:|---|---|
| `DATABASE_URL` | yes | — | PostgreSQL connection string |
| `REDIS_URL` | yes | `redis://redis:6379` | `rediss://` enables TLS automatically |
| `JWT_ACCESS_SECRET` | yes | — | Signs access tokens |
| `JWT_REFRESH_SECRET` | yes | — | Signs refresh tokens; must differ from the above |
| `ACCESS_TOKEN_EXPIRES` | no | `15m` | |
| `REFRESH_TOKEN_EXPIRES` | no | `7d` | Should match the 7-day cookie/DB expiry |
| `GITHUB_CLIENT_ID` | yes | — | OAuth App |
| `GITHUB_CLIENT_SECRET` | yes | — | OAuth App |
| `CLOUDINARY_CLOUD_NAME` | yes | — | |
| `CLOUDINARY_API_KEY` | yes | — | |
| `CLOUDINARY_API_SECRET` | yes | — | |
| `SERVER_URL` | yes | `http://localhost:$PORT` | Origin of this API; OAuth callbacks derive from it |
| `CLIENT_URL` | yes | `http://localhost:5173` | Added to the CORS allowlist; OAuth redirects land here |
| `CRON_SECRET` | prod | — | Bearer token guarding `/api/cron/*`; without it those routes return 503 |
| `PORT` | no | `8000` | |
| `NODE_ENV` | no | — | Controls Prisma query logging |
| `VERCEL` | auto | — | Set by Vercel. Skips `app.listen` and the BullMQ workers |

`localhost:3000` and `localhost:5173` are always in the CORS allowlist for local development.

### `client/.env`

| Variable | Required | Notes |
|---|:---:|---|
| `VITE_API_URL` | yes | Base URL of the API, e.g. `http://localhost:8000` |

---

## Docker

Brings up the API, PostgreSQL 17 and Redis 7 together:

```bash
cd server
docker compose up --build
```

The backend container runs `prisma migrate deploy` on start, then `npm run dev`. It reads `server/.env` via `env_file`, so set `DATABASE_URL` and `REDIS_URL` to the compose service names:

```env
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/admin_portfolio
REDIS_URL=redis://redis:6379
```

Postgres data persists in the `postgres_data` volume.

---

## API reference

Base URL: `SERVER_URL`. Three kinds of route:

- 🔒 **Protected** — requires `Authorization: Bearer <accessToken>`
- 🔑 **Public API** — requires `x-api-key: <key>`
- ⚙️ **Cron** — requires `Authorization: Bearer <CRON_SECRET>`

### Auth & tokens

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `GET` | `/api/auth/github` | — | Starts GitHub OAuth (redirect) |
| `GET` | `/api/auth/github/callback` | — | OAuth callback; redirects back to the client |
| `POST` | `/api/auth/logout` | — | Revokes the refresh token, clears the cookie |
| `POST` | `/api/token/refresh` | cookie | Rotates the refresh token, returns a new access token |

### Profile

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `GET` | `/api/user/me` | 🔒 | Current user |
| `PUT` | `/api/user/me` | 🔒 | Update profile — multipart, accepts `avatar` (image) and `resume` (PDF) |

### Content

Projects, experience and certificates share the same shape. Replace `<resource>` with `projects`, `experience`, or `certificates`.

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `POST` | `/api/<resource>` | 🔒 | Create (multipart for images) |
| `GET` | `/api/<resource>` | 🔒 | List |
| `GET` | `/api/<resource>/:slug` | 🔒 | Read one |
| `PUT` | `/api/<resource>/:slug` | 🔒 | Update |
| `DELETE` | `/api/<resource>/:slug` | 🔒 | Move to Bin (soft delete) |

Slugs are unique per user among non-deleted rows, enforced by a partial unique index.

### API keys

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `POST` | `/api/keys` | 🔒 | Create — body `{ name, expires_at? }` |
| `GET` | `/api/keys` | 🔒 | List (expired keys are auto-deactivated on read) |
| `PUT` | `/api/keys/regenerate/:id` | 🔒 | Issue a new secret for the same key record |
| `PUT` | `/api/keys/toggle/:id` | 🔒 | Flip active ↔ inactive |
| `DELETE` | `/api/keys/:id` | 🔒 | Two-step: deactivates an active key; deleting again moves it to the Bin |

### GitHub import

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `GET` | `/api/github/connect` | 🔒 | Consent flow for the `repo` scope |
| `GET` | `/api/github/connect/callback` | — | Caches the token in Redis for 1 hour; never returned to the browser |
| `GET` | `/api/github/repos` | 🔒 | List importable repos |
| `POST` | `/api/github/import` | 🔒 | Import a repo as a project |

### Dashboard, logs, contacts, bin

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `GET` | `/api/dashboard` | 🔒 | Aggregated stats for the dashboard |
| `GET` | `/api/logs` | 🔒 | Request log for this user |
| `GET` | `/api/contacts` | 🔒 | Contact inbox (read/delete only — no public submit route yet) |
| `GET` | `/api/contacts/:id` | 🔒 | One message |
| `DELETE` | `/api/contacts/:id` | 🔒 | Move to Bin |
| `GET` | `/api/bin` | 🔒 | Everything soft-deleted |
| `POST` | `/api/bin/restore` | 🔒 | Restore an item |
| `POST` | `/api/bin/empty` | 🔒 | Empty the Bin |
| `DELETE` | `/api/bin/:type/:id` | 🔒 | Permanently delete one item |

### Public

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `GET` | `/api/public` | 🔑 | The full portfolio payload |
| `POST` | `/api/analytics/github-click` | 🔑 | Track a GitHub link click |
| `POST` | `/api/analytics/live-demo-click` | 🔑 | Track a live-demo click |
| `POST` | `/api/analytics/project-click` | 🔑 | Track a project open |
| `POST` | `/api/analytics/resume-download` | 🔑 | Track a resume download |
| `POST` | `/api/analytics/contact-submission` | 🔑 | Track a contact-form submit |

### Utility

| Method | Route | Auth | Description |
|---|---|:---:|---|
| `GET` | `/` | — | Liveness ping |
| `GET` | `/api/health` | — | Health check |
| `GET` | `/api/cron/purge-tokens` | ⚙️ | Delete expired refresh tokens |
| `GET` | `/api/cron/purge-bin` | ⚙️ | Delete Bin items older than 30 days |

### Rate limits

Backed by Redis, so limits hold across instances. Keyed by user ID when a valid JWT is present, otherwise by client IP.

| Limiter | Scope | Limit |
|---|---|---|
| `apiLimiter` | All routes except `/` and `/api/health` | 200 / min |
| `writeLimiter` | Non-`GET` requests (excluding logout) | 50 / min |
| `authLimiter` | Auth routes | 20 / min per IP |

Responses carry standard `RateLimit-*` headers. A 429 returns `{ success: false, message, retryAfter }`.

---

## Consuming the public API

Create a key in **Dashboard → API Keys**, then:

```js
const res = await fetch("https://your-api.com/api/public", {
  headers: { "x-api-key": process.env.PORTFOLIO_API_KEY },
});

const { portfolio } = await res.json();
```

Response:

```jsonc
{
  "success": true,
  "source": "postgresql",        // or "redis-cache"
  "portfolio": {
    "profile": {
      "name": "Prem Raichura",
      "username": "premraichura",
      "headline": "Backend Engineer",
      "bio": "...",
      "avatar": "https://res.cloudinary.com/...",
      "resume": "https://res.cloudinary.com/...",
      "skills": [{ "category": "Backend", "items": ["Node.js", "Prisma"] }],
      "links": { "github": "https://github.com/...", "linkedin": "..." }
    },
    "projects": [{
      "title": "...", "slug": "...", "description": "...",
      "type": "...", "status": "...", "featured": true,
      "thumbnail": "...", "publisher": "...", "authors": [],
      "date": "2026-01-01T00:00:00.000Z",
      "techStack": ["react", "node"],
      "links": { "github": "...", "live": "...", "demo": "..." }
    }],
    "experience": [{
      "company": "...", "role": "...", "slug": "...",
      "description": "...", "location": "...", "mode": "remote",
      "images": [], "startDate": "...", "endDate": null,
      "isCurrent": true, "links": {}
    }],
    "certificates": [{
      "title": "...", "slug": "...", "type": "...",
      "issuer": "...", "url": "...", "linkedin": "...",
      "images": [], "issueDate": "..."
    }]
  }
}
```

Notes:

- The payload is cached in Redis for **1 hour** under `portfolio:<userId>`, and invalidated immediately whenever you edit content — so publishing feels instant.
- `source` tells you whether it came from cache or Postgres.
- Binned items and archived certificates are never included.
- Project and experience `links` arrive as an object. A link stored under the key `live` is also mirrored to `demo`.
- `skills` is always the grouped `[{ category, items }]` shape, even for older flat arrays.

Every request through the public API is attributed to the key's owner, which is what powers the analytics dashboard.

---

## Authentication

Sign-in is **GitHub OAuth only** — there is no password login.

```text
/api/auth/github
   ├── random `state` → HttpOnly cookie
   └── redirect to GitHub
              │
              ▼
/api/auth/github/callback
   ├── verify state matches the cookie
   ├── exchange code for a GitHub token
   ├── fetch profile + verified email
   ├── find user by github_id, else by email, else create
   ├── mirror the GitHub avatar to Cloudinary on first login
   ├── issue access token + refresh token
   └── redirect to CLIENT_URL/auth/github/callback
```

**Access token** — JWT, default 15 minutes, sent as `Authorization: Bearer`.

**Refresh token** — JWT, default 7 days, also persisted in the `RefreshToken` table and set as an HttpOnly `SameSite=None; Secure` cookie. `POST /api/token/refresh` **rotates** it: the old row is deleted and a new token issued, so a stolen refresh token is single-use.

On the client, `shared/lib/api.ts` handles this transparently — a 401 triggers one refresh, concurrent requests queue behind it and replay with the new token, and a transient network failure is retried once before the session is considered dead.

---

## Data model

```text
User ─┬─ API                  api keys
      ├─ Projects             soft-deletable
      ├─ Experience           soft-deletable
      ├─ Certificates         soft-deletable, archivable
      ├─ Contact              soft-deletable
      ├─ Dashboard            1:1 counters
      ├─ DashboardAnalytics   per-event rows
      ├─ VisitorSession       unique visitors
      ├─ RefreshToken
      └─ Logs
```

Soft-deletable models carry `deleted_at`. `shared/utils/softDelete.js` provides `activeWhere()` and `softDelete()` so every query filters binned rows consistently. Slug uniqueness uses a partial unique index (`WHERE deleted_at IS NULL`), which is why the Prisma schema deliberately has no `@@unique([user_id, slug])` — see the comments in `prisma/schema.prisma`.

All child rows cascade on user delete, except `Logs`, which nulls out `user_id` to preserve the audit trail.

---

## Background jobs

BullMQ queues, backed by Redis:

| Queue | Worker | Job |
|---|---|---|
| `logsQueue` | `jobs/logs` | Persist request logs written by the API gateway |
| `analyticsQueue` | `jobs/analytics` | Portfolio visits, visitor sessions, click events |
| `tokensQueue` | `jobs/tokens` | Purge expired refresh tokens |
| `binQueue` | `jobs/bin` | Purge Bin items older than 30 days |

Workers require an always-on process, so `src/app.js` only imports them when `process.env.VERCEL` is unset — local, Docker, or any long-running host.

On Vercel the scheduled cleanup runs through Vercel Cron instead, hitting `/api/cron/purge-tokens` and `/api/cron/purge-bin` on the schedule in `server/vercel.json`, guarded by `CRON_SECRET`.

> **Note:** the log and analytics *producers* still enqueue on Vercel even though no worker is running there. If you deploy serverless, either drain those queues from a separate worker process or write those records directly. See [Known gaps](#known-gaps).

---

## Deployment

Both apps deploy to Vercel.

**Server** — `server/vercel.json` rewrites every path to `api/index.js`, which exports the Express app as the serverless handler. `app.listen` is skipped when `VERCEL` is set. Build command is `npx prisma generate`; the Prisma client is built for `rhel-openssl-3.0.x`. Cron entries are declared in the same file.

**Client** — `client/vercel.json` rewrites everything to `index.html` for SPA routing.

Managed Postgres and Redis both work; a `rediss://` URL turns on TLS automatically, and the Redis client is configured with keep-alive and a bounded reconnect strategy so idle serverless instances survive dropped sockets.

Checklist:

- [ ] `SERVER_URL` and `CLIENT_URL` point at the deployed origins
- [ ] The GitHub OAuth callback matches `SERVER_URL/api/auth/github/callback`
- [ ] `CRON_SECRET` is set, or `/api/cron/*` returns 503
- [ ] `npx prisma migrate deploy` has been run against the production database

---

## Known gaps

Tracked, not yet fixed:

- Log and analytics jobs are enqueued on Vercel but no worker consumes them there.
- API keys are stored in plaintext and the `api_key` column is unindexed.
- The API gateway logs full request and response bodies, which includes the access token returned by `/api/token/refresh`.
- The access token is passed to the client as a URL query parameter after OAuth.
- `API.rate_limit` exists in the schema but nothing enforces per-key limits.
- There is no public route that *creates* a `Contact`. The inbox can read and delete, but a portfolio site has no endpoint to submit a message to — only `/api/analytics/contact-submission`, which increments a counter without storing the message. Rows currently come from `scripts/seedDummyContacts.mjs`.
- No test suite.

---

## License

ISC

## Author

**Prem Raichura** — [portfolio](https://portfolio-prem-raichura.vercel.app/) · [GitHub](https://github.com/prem-raichura) · [LinkedIn](https://www.linkedin.com/in/prem-raichura/)
