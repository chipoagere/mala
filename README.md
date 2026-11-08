# Mala — web app

Digital buddy to help explore local restaurants.

A full web rebuild of the Mala mobile app: find halal-aware restaurants that have been visited
and vetted in person before they ever show up on the map. Three sides, one codebase:

- **Traveller** (`/`, `/mood`, `/explore`, chat FAB) — pick a mood/distance, browse the map, chat
  with "Mala" (Gemini-backed), rate visits, report bad listings.
- **Restaurant partner** (`/partner`) — register a listing by WhatsApp number, track vetting
  progress, manage a dashboard once approved.
- **Staff / admin** (hidden) — reached only by a 1.2s long-press on the "mala" wordmark on the
  splash screen, then a passcode gate at `/staff-login`. Staff log in-person vetting visits and
  approve/reject/request-changes on listings. Never linked from any visible nav.

## Stack

- Next.js 16 (App Router, Turbopack)
- Postgres via **Neon** (Vercel Marketplace) + Drizzle ORM
- **Vercel Blob** for restaurant/dish photo uploads
- Leaflet + OpenStreetMap tiles for the map (free, no API key) — optional MapTiler upgrade
- Server Actions for all mutations, signed JWT session cookies (`jose`) for auth
- Gemini API for the "Ask Mala" chat, proxied through `/api/chat` so the key never reaches the browser

## Local setup

```bash
npm install
npm run db:push     # push the schema to your Neon database
npm run db:seed      # optional: seeds one demo approved restaurant
npm run dev
```

Env vars live in `.env.local` (already populated for this environment's linked Vercel project —
see `.env.example` for what each one does). The important ones to set yourself:

- `GEMINI_API_KEY` — get one at https://aistudio.google.com/app/apikey. Without it, chat replies
  fall back to a friendly "my brain glitched" message instead of erroring.
- `STAFF_PASSCODE` — change this before going live. Defaults to `mala-staff`, which is **not**
  secure — it's a soft gate, not real access control (same as the original mobile app).
- `NEXT_PUBLIC_MAPTILER_API_KEY` — optional. Leave blank to use free OpenStreetMap tiles.

`DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` are auto-provisioned by the Vercel Marketplace
integrations already installed on this project (Neon + Blob) — re-sync with:

```bash
vercel env pull .env.local --yes
```

## Deploying

This project is linked to a Vercel project already (`vercel link` was run). To deploy:

```bash
vercel          # preview deployment
vercel --prod   # production
```

Make sure `GEMINI_API_KEY`, `SESSION_SECRET`, and `STAFF_PASSCODE` are set in the Vercel
project's environment variables (Production + Preview) before deploying — `vercel env add <name>`.
