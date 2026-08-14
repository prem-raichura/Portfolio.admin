# Portfolio Admin

A multi-tenant portfolio platform. Sign in with GitHub, manage your portfolio content from an admin dashboard, generate an API key, and serve that content to any frontend through a single public endpoint.

Your portfolio site stays dumb — it fetches everything from `GET /api/public` and re-renders. Update content in the dashboard, the live site follows.

```text
Admin dashboard  ──►  API  ──►  PostgreSQL · Redis · Cloudinary
   (React SPA)          │
                        └──►  GET /api/public  ──►  your portfolio site
                                (x-api-key)
```

## Packages

| | Stack | Docs |
|---|---|---|
| [`client/`](client) | React 19, Vite, TypeScript, Tailwind | [client/README.md](client/README.md) |
| [`server/`](server) | Express 5, PostgreSQL + Prisma, Redis, BullMQ | [server/Readme.md](server/Readme.md) |

Setup, environment variables, and the API reference live in those two files.

## Features

- **Content** — projects, experience, certificates, profile (bio, skills, links, avatar, resume)
- **Public API** — one endpoint returning the whole portfolio, authenticated by API key
- **API keys** — create, regenerate, expire, activate/deactivate
- **GitHub import** — browse your repos and import one straight into a project
- **Analytics** — visits, unique visitors, click tracking, device/browser/country breakdown
- **Bin** — soft delete with restore, purged after 30 days
- **Avatar editor** — in-browser crop, rotate, filters, background removal

## License

ISC
