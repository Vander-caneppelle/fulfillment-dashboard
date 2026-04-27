# Fulfillment Dashboard

Internal dashboard to monitor unfulfilled paid orders against business and internal SLA thresholds. Reads directly from the production Postgres (read-only) and is deployed as a single Next.js service on Railway.

## What it shows

- **Total** paid orders awaiting fulfillment (test merchants excluded)
- **SLA buckets** based on `order_info.created_at`:
  - On track — ≤ 7 days
  - Above business threshold — 7–10 days
  - High risk — 10–12 days
  - Refund zone — > 12 days
- Per-order detail: merchant name, order #, days old, status, amount, market

### Definition of "not fulfilled"

```
order_info.deleted_at IS NULL
AND merchant.is_test = false
AND fulfillment_status IN ('pending','unfulfilled','partially_fulfilled')
AND LOWER(payment_status) = 'paid'
AND (order_status IS NULL OR order_status NOT IN ('refunded','cancelled','partially_refunded'))
```

## Stack

- Next.js 15 (App Router, RSC)
- TypeScript + Tailwind CSS
- `pg` driver (no ORM — single read-only connection pool)
- Deployed as one service on Railway (Nixpacks)

## Local dev

```bash
cp .env.example .env.local
# fill DATABASE_URL with the read-only connection string
npm install
npm run dev
```

Open http://localhost:3000

## Deploy to Railway

1. Push this repo to GitHub
2. In Railway → New Project → Deploy from GitHub repo
3. Add environment variable:
   - `DATABASE_URL` = read-only Postgres connection string (use `?sslmode=require`)
4. Railway auto-detects Next.js via Nixpacks; `railway.json` pins build/start commands
5. After first deploy, optionally set a custom domain in Railway → Settings → Networking

### Required env vars

| Name | Description |
|---|---|
| `DATABASE_URL` | Postgres connection string (read-only user). SSL required. |
| `PORT` | Provided automatically by Railway. |

## Auth

Currently **no auth** (development phase). Before sharing externally, gate with one of:
- Cloudflare Access / Railway private networking
- NextAuth with Google SSO restricted to `@sellabroad.io`
- Basic auth middleware reading `BASIC_AUTH_USER` / `BASIC_AUTH_PASS`

## Notes

- All queries are read-only and parameterized
- Connection pool is capped at 5 to be a polite neighbor on prod
- The page is server-rendered with `force-dynamic` so every load hits the DB; click "Refresh" to re-fetch
