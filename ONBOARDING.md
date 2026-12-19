# Kirayanama: developer guide

This guide is for anyone who will change the code: you, or a developer you hire.
It covers where things live, how to run them, and how to change the common things.

## 1. What runs where

One Node.js server serves **both** the website and the API:

- `client/`: React website (Vite). `npm run build` → `client/dist/`
- `server/`: Express API. In production it also serves `client/dist/`
- Database: MongoDB. Locally/demo it uses a **built-in in-memory MongoDB** (no install), which re-creates the demo PG on every start
- Every PG (organisation) has its own data. All tenant-owned models carry an `orgId` (`server/src/lib/tenantPlugin.js`)

## 2. Run locally

```bash
cd client && npm install && npm run build
cd ../server && npm install && cp .env.example .env
# .env → USE_MEMORY_DB=true  SEED_ON_BOOT=true  DEMO_MODE=1
node src/server.js            # http://localhost:5000
```

Live editing: `npm run dev` in `server/` (port 5000) and `client/` (port 8080, proxies `/api`).

Logins: `owner@kirayanama.in / Admin@123`, `tenant@kirayanama.in / Tenant@123`, `staff@kirayanama.in / Staff@123`.

## 3. Roles

| Role | Login lands on | Notes |
|---|---|---|
| `admin` (Owner) | `/admin` (Today) | Full access |
| `admin` + `managerProfile` (Manager / Warden) | `/admin` | No billing, settings, audit log or making managers. Money screens only if `managerProfile.canSeeMoney` is on. Rules: `managerBlock()` in `server/src/middleware/auth.middleware.js` |
| `staff` | `/staff` | Fine-grained permissions (`server/src/lib/permissions.js`) |
| `tenant` | `/tenant` | Own rent, complaints, visitors, notice to leave |

The owner turns a staff member into a manager from **Staff → Edit → Make Manager / Warden** (`PUT /api/staff/:id/manager`).

## 4. Common changes

| I want to… | Edit |
|---|---|
| Change plan prices / limits / trial days | `server/src/lib/plans.js` (website reads it from the API) |
| Change WhatsApp message text | `server/src/controllers/rent.controller.js` (reminder, receipt), `tenant.controller.js` (welcome) |
| Change demo PG data | `server/src/seed/seed.js` |
| Add a demo prospect (`/demo?d=name`) | `client/src/lib/demoLeads.js` |
| Change Hindi / English words | `client/src/lib/i18n.jsx` |
| Change the owner menu (Simple mode) | `SIMPLE_ADMIN` in `client/src/layouts/DashboardLayout.jsx` |
| Change colours / logo | `client/src/index.css` (brand colours), `client/src/components/brand/`, `client/public/favicon.svg` |
| Change the landing page | `client/src/pages/public/Landing.jsx` |
| Change the police verification form | `policeForm` in `server/src/controllers/tenant.controller.js` |

## 5. Rent logic (important)

- `POST /api/rents/generate` makes bills for a month. It respects:
  - `settings.rent.cycleMonths` (1/3/6/12) or the tenant's own `tenantProfile.cycleMonths`
  - months already covered by a multi-month bill are skipped
  - `settings.rent.prorateFirstMonth`: first bill only for days stayed
- A `Rent` has `totalAmount`, `amountPaid`, `payments[]`. `balance` and `periodLabel` are added in JSON.
  It becomes `paid` automatically when `amountPaid >= totalAmount`.
- `recordPayment()` in `rent.controller.js` is the single place money is recorded (cash, UPI claim confirm, gateway).
- `assertUtrUnused()` blocks a UTR that is already used on any other bill.

## 6. Key environment variables

| Variable | Meaning |
|---|---|
| `MONGO_URI` / `USE_MEMORY_DB` | Real database (Atlas) vs built-in demo database |
| `DEMO_MODE=1` | Enables `/demo` links and the shared demo PG (reset nightly) |
| `SEED_ON_BOOT` | Create demo data on start |
| `PLATFORM_ADMIN_EMAILS` | Emails that see the seller console `/admin/platform` |
| `PLATFORM_UPI`, `PLATFORM_WHATSAPP` | Where owners pay you for their plan |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Login secrets (long random strings) |
| `APP_URL` / `CLIENT_URL` / `PUBLIC_URL` | Your site address (links in WhatsApp / receipts) |
| `ALLOW_EMBED` | Allow the site inside an iframe (preview tools only) |
| `CLOUDINARY_URL` | Keep uploaded photos/documents permanently |
| `RAZORPAY_*`, `SMTP_*`, `WHATSAPP_*`, `SENTRY_DSN` | Optional live services, see `docs/PRODUCTION.md` |

Full list with comments: `server/.env.example`.

## 7. Tests

```bash
cd server && npm test   # 193 tests, uses in-memory MongoDB
cd client && npm test   # 11 tests
```

`server/test/pg-fixes.test.js` covers part payments, duplicate UTR, prorate, fee cycles, notice, police form and manager access.
`server/test/kirayanama.test.js` covers Today, pay links, demo login, signup, isolation and the seller console.

## 8. Gotchas

- The in-memory database **wipes on every restart**. Use Atlas (`MONGO_URI`) for real customers.
- On Render free, uploaded files vanish on restart unless `CLOUDINARY_URL` is set (data in MongoDB is safe).
- Inline `<script>` tags are blocked by the security policy (CSP). Put scripts in `client/public/`.
- Login body uses the field `email`, but it also accepts a 10-digit mobile number.
