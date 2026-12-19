# Kirayanama — PG ka poora hisaab, ek phone pe

Kirayanama is a PG / hostel management app for owners in Haldwani (Uttarakhand).
It is built on **Quarters** (github.com/parmarprashantsingh883/hostelhub, MIT license).
The original copyright and the LICENSE are kept as the MIT license requires.

## What we changed on top of Quarters

| Area | Change |
|---|---|
| Brand | New name, logo (blue house + marigold door), deep-blue `#1D4E89` + marigold `#E9A23B` palette, light sidebar, Inter + Noto Sans Devanagari |
| **Simple mode** | Owner menu = 6 daily screens (Aaj · Kamre & Beds · Kirayedar · Kiraya · Kharcha · Settings) + "also useful". "All features" switch shows all 26 Quarters modules |
| **Aaj (Today)** | New owner home: confirm UPI payments, rent pending with WhatsApp / cash buttons, "remind all one by one", make bills, leaving soon → deposit, free beds → share on WhatsApp, complaints, police verification. `GET /api/dashboard/today` |
| **Direct UPI pay link** | Every rent has a private `/pay/<token>` page (no login). Pay button opens GPay/PhonePe/Paytm with the owner's UPI ID + exact amount; tenant enters the UTR; owner confirms on Aaj → paid + receipt + WhatsApp receipt link. Zero gateway fee, the app never holds money. `GET/POST /api/public/pay/:token[/claim]`, `GET /api/rents/:id/pay-link`, `PUT /api/rents/:id/claim/confirm|reject` |
| WhatsApp text | Hinglish reminder / receipt / welcome messages with the pay link |
| **Hindi / English** | `EN | हिं` toggle on owner menu, tab bar, Aaj and the pay page |
| Phone UX | Bottom tab bar (Today · Beds · Tenants · Rent · More), stacked action buttons, 360 px friendly |
| Join QR | `/admin/join-qr`: printable reception poster → public booking form |
| **Demo mode** | `DEMO_MODE=1`: `/demo?d=<lead>` opens the app already logged in with the prospect's PG name; expired sessions silently re-login; in-memory DB re-seeds a Haldwani girls PG on every boot |
| Demo data | "Shivalik Girls PG, Mukhani": pahadi names, Haldwani rents, UPCL bill, local menu, 2 UTR claims waiting, 1 tenant on notice |
| Deploy | One service serves website + API (`client/dist`), `render.yaml` for a free Render demo, keep-awake ping, small Mongo cache (fits 512 MB) |
| Tests | Quarters' 166 tests still pass + `test/kirayanama.test.js` (Aaj, pay link, UTR claim, demo login) |

## Run locally
```
cd client && npm install && npm run build
cd ../server && npm install && cp .env.example .env   # set DEMO_MODE=1, USE_MEMORY_DB=true
node src/server.js        # http://localhost:5000/demo?d=petals
```
