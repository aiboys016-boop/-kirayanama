<div align="center">

<img src="client/public/favicon.svg" width="72" alt="Kirayanama logo" />

# Kirayanama

### PG ka poora hisaab, ek phone pe

**PG and hostel management app for Indian owners.** Collect rent on UPI without fees, see who has paid, fill beds faster, and keep tenant records safe. Works in Hindi and English, on any phone.

[Live demo](#-live-demo) · [Features](#-what-it-does) · [Pricing](#-pricing) · [Go live](DEPLOY_RENDER.md) · [Demo script](docs/DEMO_SCRIPT.md)

</div>

<p align="center">
  <img src="docs/screens/owner-today.jpg" alt="Kirayanama owner Today screen" width="860" />
</p>

---

## 🏠 Who it is for

| Who | What they get |
|---|---|
| **PG owner** | One "Today" screen: who paid, who didn't, free beds, complaints, who is leaving. Sends WhatsApp reminders in one tap. |
| **Manager / Warden** | Runs the PG day to day. The owner decides if the warden can see money (profit, expenses, salaries). |
| **Tenant / Student** | Pays rent from a link with GPay / PhonePe / Paytm, with **no app to install**. Gets a receipt, raises complaints, gives notice to leave. |
| **Staff** (cook, cleaner, guard) | Sees only their own work: complaints to fix, visitors at the gate, attendance. |

It works for **PGs, co-living and college hostels**. A hostel can bill every 3 or 6 months (semester) instead of every month.

## 🎯 Problems it solves

These come from real complaints by Indian PG owners and tenants:

| Problem | How Kirayanama fixes it |
|---|---|
| Chasing rent every month | Bills are made automatically. One-tap WhatsApp reminder with a pay link. "Remind all one by one" button. |
| Fake or reused payment screenshots | Tenant enters the UPI UTR number. The **same UTR can never be used twice**; the app tells you which bill it was already used for. |
| Tenant pays only part of the rent | Part payments are recorded. The app shows "₹4,000 paid, ₹2,000 left". The receipt is made when the bill is fully paid. |
| Tenant joins on the 15th | First month is charged **only for the days stayed** (you can switch this off). |
| Hostels collect fees for 3 or 6 months | Fee cycle of 1 / 3 / 6 / 12 months, for the whole PG or per tenant. |
| "I gave notice!" / "No you didn't" fights over deposit | Tenant gives notice **in the app**. The date is saved and the owner is told right away. |
| Police verification | One button makes a filled **tenant verification form (PDF)** with all details, ready for the police station or the Uttarakhand portal. |
| Electricity bill disputes | Split the room's bill by units between occupants. Everyone sees their share on the bill. |
| Deposit confusion when someone leaves | Deposit ledger + move-out settlement with deductions and a PDF statement. |
| Tenants won't download an app | The pay page, receipts and booking form open in any browser. No login needed. |
| Cash payments with no record | "Got cash" button: records it, makes a receipt, sends it on WhatsApp. |

## 💸 Rent goes straight to the owner, with zero fees

```
Owner taps "Remind on WhatsApp"
        ↓
Tenant opens the link → "Pay ₹6,500" opens GPay / PhonePe / Paytm
        ↓   (money goes directly to the owner's own UPI ID)
Tenant types the 12-digit UTR
        ↓
Owner sees it on "Today" → taps "Received ✓"
        ↓
Bill marked paid + PDF receipt + WhatsApp receipt link
```

Kirayanama **never holds the money**, so there is no payment-gateway cut. Online card payment through Razorpay is also built in if an owner wants it.

## ✨ What it does

**Daily work (Simple mode, 6 screens)**
- **Today**: everything that needs attention today, in one list
- **Rooms & Beds**: bed-wise occupancy, add 101–110 in one go, share free beds on WhatsApp
- **Tenants**: name + mobile is enough to start; auto login and a WhatsApp welcome message
- **Rent**: auto bills, part payments, late fee, discount, electricity split, UPI claims, receipts
- **Expenses**: spend, profit and loss per month
- **Settings**: UPI ID, due date, late fee, fee cycle, notice period

**Also included (tap "All features")**
Complaints with photos · Visitors and gate pass · Food menu with ratings · Notices · Agreements (e-sign) · Documents / KYC · Deposit settlements · Staff, attendance and payroll · Manager / Warden access · Bookings and leads · Join-QR poster for reception · Assets and inspections · Reports with CSV export · Audit log · Recycle bin · Hindi / English · Dark mode · 2-step login (2FA)

**For selling (you, the seller)**
- Every owner signs up and gets their **own PG with their own data**, and a 30-day free trial
- **Seller console** (`/admin/platform`): all PGs, trial / paid-till dates, activate a plan after UPI payment, extend trial, suspend
- **Personal demo links**: `/demo?d=<lead>` opens the app already logged in, showing the prospect's own PG name

## 📸 Screens

| Owner phone | Tenant phone | Pay page (no app) |
|---|---|---|
| <img src="docs/screens/owner-phone.jpg" width="240" /> | <img src="docs/screens/tenant-phone.jpg" width="240" /> | <img src="docs/screens/pay-phone.jpg" width="240" /> |

| Rent & payments | Beds |
|---|---|
| <img src="docs/screens/rent.jpg" width="420" /> | <img src="docs/screens/beds.jpg" width="420" /> |

| Make a Manager / Warden | Website |
|---|---|
| <img src="docs/screens/manager.jpg" width="420" /> | <img src="docs/screens/landing.jpg" width="420" /> |

## 🔑 Live demo

Demo data is a made-up girls PG ("Shivalik Girls PG"). It resets every night.

| Login as | Email / mobile | Password |
|---|---|---|
| Owner | `owner@kirayanama.in` | `Admin@123` |
| Tenant | `tenant@kirayanama.in` | `Tenant@123` |
| Staff | `staff@kirayanama.in` | `Staff@123` |

The login page also has one-tap demo buttons. For a prospect, send `https://<your-site>/demo?d=<lead>` instead.

## 💰 Pricing

| Plan | Monthly | Yearly | Size |
|---|---|---|---|
| **Chhota PG** | ₹299 | ₹2,999 | up to 15 rooms / 30 tenants |
| **Bada PG** | ₹499 | ₹4,999 | up to 40 rooms / 80 tenants |
| **PG Group** | ₹999 | ₹9,999 | unlimited |

First 30 days free. Optional one-time setup (we enter rooms and tenants): ₹999.
Prices live in one file: `server/src/lib/plans.js`.

## 🚀 Run it on your computer

Needs **Node 20+**. No database install needed; it uses a built-in demo database.

```bash
# 1) build the website
cd client && npm install && npm run build

# 2) start the server (serves website + API on one port)
cd ../server && npm install && cp .env.example .env
#    in .env set: USE_MEMORY_DB=true  SEED_ON_BOOT=true  DEMO_MODE=1
node src/server.js
```

Open **http://localhost:5000** (demo link: http://localhost:5000/demo?d=petals).

For live editing, run `npm run dev` in `server/` and in `client/` (website on http://localhost:8080).

## 🌐 Go live

- **Zero-config**: on Render choose *Web Service → Node*, Build `npm run build`, Start `npm start`. No environment variables needed: without `MONGO_URI` it runs as a demo, with `MONGO_URI` it keeps real data.
- **[DEPLOY_RENDER.md](DEPLOY_RENDER.md)**: step-by-step (Hinglish) to put it online free on Render, then add MongoDB Atlas for real customers.
- **[docs/PRODUCTION.md](docs/PRODUCTION.md)**: full production checklist (backups, email, file storage, WhatsApp API, error tracking).

Everything works without paid keys. WhatsApp uses click-to-send links, email is logged, and payments use the owner's UPI. Add keys later to switch each one to full automation.

## 🧱 Built with

- **Web**: React 18 · Vite · Tailwind CSS · Recharts · Hindi / English
- **Server**: Node.js · Express · MongoDB (Mongoose) · JWT · Zod · PDFKit
- **Optional services**: Razorpay · WhatsApp Cloud API / Twilio · Cloudinary · Sentry · SMTP
- **Quality**: 193 server tests + 11 web tests (Vitest), GitHub Actions CI, Docker

```
kirayanama/
├─ client/        React website + owner / tenant / staff apps
│  └─ src/pages/  public · admin · tenant · staff · shared
├─ server/        Express API, models, PDF receipts, seed data
│  ├─ src/
│  └─ test/       API tests
├─ docs/          production guide, demo script, screenshots
├─ render.yaml    one-click Render setup
└─ docker-compose.yml
```

Developer notes (where things are, how to change them): **[ONBOARDING.md](ONBOARDING.md)**.
Full list of what we built: **[KIRAYANAMA.md](KIRAYANAMA.md)**.

## 🧪 Tests

```bash
cd server && npm test     # 193 API tests
cd client && npm test     # 11 UI tests
```

## 📄 License

MIT, see [LICENSE](LICENSE). Kirayanama started from the open-source Quarters project (MIT) and has been heavily rebuilt for Indian PGs.

<div align="center"><sub>Made in Uttarakhand for PG owners 🏔️ · hello@kirayanama.in</sub></div>
