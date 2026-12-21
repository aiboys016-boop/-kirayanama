# Find-PG Feature — Kirayanama

## Overview

**Find-PG** is a PG discovery page for Kirayanama — a PG & hostel management platform. It lets users search, filter, and discover verified PGs in their area, with a **food-first** approach as the key differentiator.

## Route

- **Public page:** `/find-pg`
- **Public API:** `GET /api/public/pgs` (no authentication required)
- **Admin API:** `GET / POST / PUT / DELETE /api/pg-listings` (owner-only, requires admin role)

## Frontend

**File:** `client/src/pages/public/FindPg.jsx`

### Components

| Component | Description |
|-----------|-------------|
| **Hero** | Brand gradient header with search bar — "College, coaching ya area likho…" |
| **Cluster banner** | Location selector — Haldwani, Nainital, Rudrapur, Kashipur |
| **Filters** | All, Girls, Boys, MBGPG, Coaching, Food (Included), Budget (≤ ₹6k) |
| **Sort dropdown** | Featured, Rent ↑, Rent ↓, Food rating, Distance |
| **PG Card** | Cover gradient, verified badge, gender badge, save/heart, food-first highlight, price, review preview, Details CTA |
| **Detail Sheet** | Modal with full PG details |

### PG Card Content

- Cover with gradient + decorative sheen overlay
- Verified badge (green)
- Gender badge (Girls/Boys)
- Save/heart button (toggle)
- Location pin + distance
- PG name
- Sharing type chips (Single, Double, Triple)
- Food type chips (Included / Optional)
- **Food-first highlight row** — food line, eta, meal count, food rating ★ (the key differentiator)
- Top review with star rating
- Price + "Details" button

### Detail Sheet Content

- Cover image with badges
- Title + food rating
- Tags
- Food-first highlight (expanded)
- **Rent breakdown** — monthly rent, food, deposit, notice period, first month approx.
- **Meals & timing** — grid of meal slots with items
- **Food menu** — sample menu with prices
- **Amenities** — grid with icons (Wi-Fi, Power Backup, Security, etc.)
- **Resident reviews** — with avatars and ratings
- **Why this PG** — feature highlights
- **Owner contact** — direct call button
- **Sticky CTAs** — Chat + Visit/Enquiry

### Search & Filter Logic

- **Search:** Matches name, tags, foodline, distance
- **Filters:** Gender, location (MBGPG/Coaching), food type, budget
- **Sort:** Featured (verified first, then food rating), rent ascending/descending, food rating, distance

## Backend

### MongoDB Model: `PgListing`

**File:** `server/src/models/PgListing.js`

| Field | Type | Description |
|-------|------|-------------|
| `name` | String | PG name (required, indexed) |
| `slug` | String | URL-friendly slug (unique, indexed) |
| `orgId` | ObjectId | Organization reference (nullable) |
| `gender` | Enum | girls, boys, coed |
| `type` | Enum | PG, Hostel |
| `verified` | Boolean | Verified badge |
| `availability` | Enum | available, limited, full |
| `cover` | String | Gradient CSS for cover |
| `price` | Number | Monthly rent |
| `deposit` | Number | Security deposit |
| `notice` | Number | Notice period in days |
| `food` | Enum | Included, Optional, Not available |
| `foodPrice` | Number | Food price per meal (if optional) |
| `foodRate` | Number | Food rating (1-5) |
| `foodline` | String | Food description |
| `distanceKm` | Number | Distance in km |
| `distance` | String | Display distance text |
| `eta` | String | Walk time estimate |
| `cluster` | String | Area/town (default: Haldwani) |
| `tags` | Array | Search tags |
| `sharing` | Array | Room sharing types |
| `amenities` | Array | Facility list |
| `meals` | Array | { time, emoji, items } |
| `menu` | Array | { emoji, name, slot, price } |
| `reviews` | Array | { name, rating, text, ago } |
| `feats` | Array | Featured highlights |
| `owner` | String | Owner name |
| `phone` | String | Owner phone |
| `isActive` | Boolean | Active/inactive listing |

### API Routes

**File:** `server/src/routes/pgListing.routes.js`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/pg-listings` | Admin | List all active listings (filtered by cluster) |
| `GET` | `/api/pg-listings/:slug` | Admin | Get single listing by slug |
| `POST` | `/api/pg-listings` | Admin | Create new listing |
| `PUT` | `/api/pg-listings/:slug` | Admin | Update listing |
| `DELETE` | `/api/pg-listings/:slug` | Admin | Delete listing |

**File:** `server/src/routes/public.routes.js`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/public/pgs` | None | Public listing discovery (sorted by foodRate desc) |

### API Controller

**File:** `server/src/controllers/pgListing.controller.js`

- **`listListings`** — Admin: list all active listings, optional `cluster` filter
- **`getListing`** — Admin: get by slug
- **`createListing`** — Admin: create with auto-slug generation, duplicate slug check
- **`updateListing`** — Admin: update with slug regeneration if name changes
- **`deleteListing`** — Admin: soft delete
- **`publicListings`** — Public: list active listings sorted by food rating

## Demo Data

**File:** `server/src/seed/seed.js`

6 pre-seeded PGs for Haldwani campus-town area:

| PG Name | Gender | Price | Food Rate | Distance |
|---------|--------|-------|-----------|----------|
| Petals Girls PG | Girls | ₹6,500 | ★4.8 | 0.4 km |
| Shivalik Girls PG | Girls | ₹5,800 | ★4.6 | 0.7 km |
| Vaishnav Boys PG | Boys | ₹4,500 | ★4.3 | 1.2 km |
| Mukhani Girls PG | Girls | ₹5,200 | ★4.7 | 0.9 km |
| Coaching Hub Boys PG | Boys | ₹5,000 | ★4.5 | 0.5 km |
| Annapurna Girls PG | Girls | ₹6,000 | ★4.9 | 0.6 km |

## Route Registration

**File:** `client/src/App.jsx`
- `<Route path="find-pg" element={<FindPg />} />` — lazy loaded

**File:** `server/src/app.js`
- `app.use('/api/pg-listings', pgListingRoutes)` — admin management
- `app.use('/api/public', publicRoutes)` — includes `/pgs` public endpoint

## Tech Stack

- **Frontend:** React 18, React Router, Framer Motion (animations), Lucide React (icons), Tailwind CSS
- **Backend:** Node.js, Express, Mongoose (MongoDB), Zod (validation)
- **Database:** MongoDB (in-memory for demo, persistent for production)

## Security

- **Public endpoint** (`/api/public/pgs`) — no auth required, only returns `isActive: true` listings
- **Admin endpoints** (`/api/pg-listings`) — require `authorize('admin')` JWT middleware
- **Tenant isolation** — `orgId` scoped via tenant plugin
- **NoSQL injection protection** — sanitize middleware strips `$` and `.` keys

## Files in This Feature

```
client/src/pages/public/FindPg.jsx          — Main frontend page
client/src/App.jsx                          — Route registration
server/src/models/PgListing.js             — MongoDB schema
server/src/controllers/pgListing.controller.js — API controller
server/src/routes/pgListing.routes.js      — Admin API routes
server/src/routes/public.routes.js         — Public API route
server/src/seed/seed.js                    — Demo PG data
server/src/app.js                          — Route mounting
```
