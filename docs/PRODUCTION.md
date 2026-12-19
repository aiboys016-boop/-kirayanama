# Kirayanama — Production Runbook

The checklist for taking a Kirayanama deployment from demo to paying customers.
Everything ships **mock-first**: with no keys set, payments, email, WhatsApp/SMS
and error tracking all run in safe demo modes. Each section below flips one of
them live.

## 1. Environment matrix (server)

| Variable | Required in prod | Purpose |
|---|---|---|
| `NODE_ENV` | ✅ `production` | enables prod guards in `config/env.js` |
| `MONGO_URI` | ✅ | Atlas connection string — boot fails without it |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | ✅ | long random strings; rotating them logs everyone out |
| `CLIENT_URL` | ✅ | FE origin — CORS allowlist + links in email |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | for live billing + rent | unset = mock gateway (demo checkout) |
| `RAZORPAY_WEBHOOK_SECRET` | recommended with live billing | unset = webhook returns 501 (disabled); set = signed `order.paid`/`payment.captured` activate the plan server-side even if the payer closes the tab |
| `SMTP_HOST/PORT/USER/PASS` | for real email | unset = emails logged, not sent |
| `CLOUDINARY_URL` | ✅ on ephemeral hosts | unset = uploads on local disk (WIPED on restart); set = avatars/documents/complaint photos persist. Discrete `CLOUDINARY_CLOUD_NAME`/`_API_KEY`/`_API_SECRET` also accepted |
| `SENTRY_DSN` | recommended | unset = error tracking off; set = 5xx + crashes reported with org/user context |
| `SENTRY_TRACES_RATE` | optional | APM sample rate, default `0.1` |
| `SEED_ON_BOOT` | ❌ never in prod | demo-only convenience |

Client build-time: `VITE_API_URL` (the API origin for split deploys).

## 2. SaaS billing goes live

1. Set the Razorpay keys — `POST /api/billing/checkout` switches from the demo
   gateway to real orders automatically (price is resolved server-side from
   `server/src/lib/plans.js`; the client never sends an amount).
2. Plan prices/limits live in `plans.js` only. The FE and the landing page read
   them via `GET /api/billing/plans` — edit one file to change pricing.
3. Trials: every signup gets `TRIAL_DAYS` (30 days, "first month free") of the Bada PG plan. Lapsed orgs are
   write-frozen with a 3-day grace (`GRACE_DAYS`); reads and the Billing page
   stay open so owners can renew themselves.
4. Webhook: in the Razorpay dashboard add a webhook to
   `https://<api-host>/api/billing/webhook` for `order.paid` + `payment.captured`,
   and set its secret as `RAZORPAY_WEBHOOK_SECRET`. Checkout stamps the order
   `notes` with `{orgId, planId, cycle}`; the signed webhook activates the plan
   idempotently even if the payer closes the tab before the client callback runs.

## 3. Legal & data rights (India DPDP)

- Public **Terms** (`/terms`) and **Privacy** (`/privacy`) pages ship in the
  client; the register form links both and records consent copy. Review the
  copy with counsel and set your real support/grievance email (currently
  `hello@kirayanama.in`).
- Self-serve data rights are live under **Profile → Privacy & data**:
  `GET /api/auth/export-data` (JSON export) and `DELETE /api/auth/account`
  (owner deletes the whole org + all its data; residents/staff are routed to
  their admin). Both require the caller to be authenticated; deletion requires
  the current password.

## 4. Database

- **Backups**: enable Atlas **Continuous Cloud Backup** (M10+) or scheduled
  snapshots (M2/M5) — this is an Atlas console setting, not code. Test a
  restore once before onboarding a paying customer.
- **Multi-tenancy**: every tenant-owned collection is scoped by `orgId`
  (`lib/tenantPlugin.js`). New models MUST apply the plugin; new public
  endpoints MUST resolve the org from the link (`?org=<slug>`, see
  `middleware/tenant.middleware.js`).
- **Legacy data**: documents created before multi-tenancy have no `orgId` and
  are only visible to legacy accounts without one. For a clean demo DB, drop
  and re-seed (`npm run seed`).
- **File uploads**: avatars, ID documents and complaint photos go through
  `services/storage.service.js` — Cloudinary when `CLOUDINARY_URL` is set,
  local disk otherwise. On Render/Vercel the local disk is ephemeral, so
  **set `CLOUDINARY_URL` in production** or uploaded files vanish on redeploy.
  (Server-generated PDFs — receipts/settlements — still write to local disk
  and are regenerated on demand; move them to storage.service if you pin URLs.)

## 5. Email deliverability

SMTP alone lands in spam. Before real customers:
1. Send from a domain you own (not gmail), via a transactional provider
   (Resend / SES / Postmark / Brevo free tiers all work with the existing
   SMTP config).
2. Add **SPF + DKIM + DMARC** DNS records for that domain.

## 6. Observability

- Set `SENTRY_DSN` → 5xx responses, unhandled rejections and crashes are
  captured with method/url/orgId/userId context (`config/monitoring.js`).
- Uptime: point a free monitor (UptimeRobot/BetterStack) at `GET /api/health`;
  `GET /api/ready` is the DB-aware probe for load balancers.
- Logs: `morgan combined` on stdout — Render/Railway capture these natively.

## 7. CI / deploys

- GitHub Actions (`.github/workflows/ci.yml`) runs the server suite and the
  client lint+test+build on every push/PR to `main`.
- Render (API) and Vercel (client) auto-deploy from `main`. For a staging
  environment, create a second Render service + Vercel preview pointed at a
  `staging` branch with its own Atlas database.

## 8. Security hardening (shipped)

- **Two-factor auth (TOTP)** — opt-in per user under Profile → Security. Standard
  authenticator apps; 10 one-time backup codes issued on enable. Login is a
  two-step flow (`/auth/login` → `/auth/login/mfa`). No env needed.
- **Brute-force lockout** — 5 failed passwords locks an account for 15 minutes
  (`MAX_LOGIN_ATTEMPTS` / `LOCK_MINUTES` in `auth.controller.js`), on top of the
  IP rate limiter.
- **Audit log** — security/money-sensitive actions (sign-ins & failures, 2FA
  changes, staff-access changes, resident/staff removal, plan changes, data
  export) are recorded per-org and shown at **/admin/audit**.
- **CSP + security headers** — Helmet CSP on the API; `client/vercel.json` sets
  CSP + HSTS + X-Frame-Options + nosniff + Referrer/Permissions-Policy on the
  SPA. `connect-src` is `'self' https:` so the split deploy works; tighten it to
  your exact API origin once known.
- **Dependency scanning** — CI fails on high/critical `npm audit` advisories;
  Dependabot (`.github/dependabot.yml`) opens weekly update PRs.

## 9. Backups, DR & secrets

- **Backups**: enable Atlas **Continuous Cloud Backup** (M10+) or scheduled
  snapshots (M2/M5) — Atlas console, not code. **Do a test restore** into a
  throwaway cluster once before onboarding a paying customer.
- **DR runbook**: (1) restore the latest snapshot to a new cluster, (2) point
  `MONGO_URI` at it, (3) redeploy the API, (4) re-run the §10 smoke test.
  Uploaded files live in Cloudinary (independently durable); server-generated
  PDFs regenerate on demand.
- **Secrets**: never commit `.env`. Store prod secrets in the host's secret
  store (Render/Vercel env vars). Rotate `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET`
  on suspected compromise (logs everyone out). Keep Razorpay/Cloudinary/SMTP
  keys least-privilege.

## 10. Pre-launch smoke test (5 minutes)

1. Sign up a fresh org → lands on an empty dashboard, Billing shows a 14-day
   Pro trial.
2. Add a room + resident → generate rent → pay (live gateway) → receipt PDF
   downloads and its QR verifies at `/verify/:id`.
3. Billing → choose a plan → complete checkout → plan shows Active.
4. Public enquiry link `/book?org=<slug>` → lead appears in that org's Leads
   board only.
5. Log in as staff → confirm a permission-gated action 403s until granted in
   Staff Access.
