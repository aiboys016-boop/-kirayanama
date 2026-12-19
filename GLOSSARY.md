# Glossary — Kirayanama

Shared language for this repo. Use these words in code, tests, issues and chat.

| Term | Meaning | In code |
|---|---|---|
| **Organization (Org)** | One PG/hostel business on the platform. All data belongs to one Org. | `Organization`, `orgId` |
| **Property type** | Whether the Org is a PG or a Hostel (chosen at signup). | `Organization.propertyType`: `pg` \| `hostel` |
| **Owner** | The admin who created the Org. Only the Owner sees billing, settings and managers. | `User.role = 'admin'` without `managerProfile` |
| **Manager / Warden** | An admin who is not the Owner. Sees money only if the Owner allows it. | `User.managerProfile.canSeeMoney` |
| **Staff** | Cook, cleaner, guard etc. Gets attendance and payroll. | `User.role = 'staff'`, `staffProfile` |
| **Tenant** | A person living in the PG. Never needs an app download — uses pay links. | `User.role = 'tenant'`, `tenantProfile` |
| **Tenant status** | `active` (living), `inactive`, `moved_out`. | `tenantProfile.status` |
| **Room / Bed** | A room has a type (single/double/triple/dormitory) and N beds; occupancy = filled beds. | `Room` |
| **Rent** | One bill for one tenant for one period (rent + electricity + late fee − discount). | `Rent` |
| **Billing cycle** | How many months one Rent covers: 1/3/6/12. Org default, tenant can override. | `Settings.rent.cycleMonths`, `tenantProfile.cycleMonths`, `Rent.periodMonths` |
| **Part payment** | A Rent paid in pieces; `amountPaid` grows until it reaches `totalAmount`. | `Rent.amountPaid`, payments list |
| **Proration** | Mid-month join pays only for the days left. | rent generation |
| **Pay link** | Public link sent on WhatsApp; tenant opens it and pays by UPI without logging in. | `/api/rents/:id/pay-link`, `/api/public/pay/:token` |
| **UPI claim** | Tenant says "I paid" and enters the UTR; Owner confirms or rejects. | `Rent.claim.status`: `none` \| `claimed` \| `rejected` |
| **UTR** | 12-digit UPI transaction reference. The same UTR can never be used twice. | duplicate-UTR check |
| **Deposit ledger** | Security deposit history: deposit, deductions, refund. | `DepositLedger` |
| **Settlement** | Final money calculation when a tenant moves out. | `settlement.service.js` |
| **Notice** | Tenant's move-out notice; default 30 days. | `Notice`, `/api/tenants/:id/notice` |
| **Police form** | Uttarakhand tenant police verification PDF, prefilled. | `/api/tenants/:id/police-form` |
| **Today screen** | Owner's home: collected, pending, claims, beds, complaints for today. | `/api/dashboard/today` |
| **Demo mode** | No `MONGO_URI`: in-memory DB, seeded sample PG, resets nightly. `/demo?d=<slug>` opens a lead's personalised demo. | `DEMO_MODE`, `autostart.js` |
| **Platform plan** | What the Owner pays Kirayanama: Chhota PG ₹299, Bada PG ₹499, PG Group ₹999 per month; 30-day trial. | `Organization` subscription |

## Avoid

- "Customer" for Tenant (customer = the PG Owner who pays us).
- "Hostel" when you mean any Org — say Org; Hostel is one property type.
