# Kirayanama — notes for coding agents

Kirayanama is a PG / hostel management web app for Indian PG owners (UPI rent, tenants, rooms, deposits, complaints, police verification). One deployment is **multi-tenant**: every PG owner gets their own `Organization`, and all data is scoped by `orgId`.

Read `GLOSSARY.md` before touching domain code. Speak to the user in simple Hinglish.

## Stack

- `client/` — React + Vite (built into `client/dist`, served by the server)
- `server/` — Node 22, Express, Mongoose (MongoDB), Zod validators, Vitest
- `server/src/autostart.js` — zero-config start: no `MONGO_URI` ⇒ in-memory DB + DEMO mode (seeded, resets nightly); with `MONGO_URI` ⇒ real data
- Live demo: https://kirayanama-demo.onrender.com (Render, Docker, root `Dockerfile`)

## Commands

```bash
# server tests (193) — use a /var/tmp TMPDIR, mongo-memory fills /tmp
cd server && TMPDIR=/var/tmp/mtest npx vitest run
# client tests + build
cd client && npx vitest run && TMPDIR=/var/tmp/vb npx vite build
# run everything like production
npm run build && npm start
```

## Rules

- Every query on tenant data must filter by `orgId` (never leak one PG's data to another).
- Money features respect `managerProfile.canSeeMoney` (Manager/Warden = admin who is not the owner).
- Zod validators strip unknown fields — add new fields to the validator too.
- Helmet CSP blocks inline scripts; put scripts in `client/public/`.
- `npm ci` must stay in sync with lock files (Render build fails otherwise).
- Small, tested steps: write/adjust a test, then the code (`/tdd`).

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the repo root + `docs/adr/`. See `docs/agents/domain.md`.

### Installed skills (mattpocock/skills, copied into `.agents/skills/` and `.claude/skills/`)

`/grill-me`, `/grill-with-docs`, `/grilling`, `/to-spec`, `/implement`, `/tdd`, `/diagnosing-bugs`, `/code-review`, `/domain-modeling`, `/improve-codebase-architecture`, `/handoff`. Update with `npx skills@latest update`.
