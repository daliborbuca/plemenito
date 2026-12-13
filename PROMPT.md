# Prompt: upgrade Plemenito into a portfolio-grade product demo

You are working in the repository `daliborbuca/plemenito`, a Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Supabase app deployed on Vercel at https://plemenito.vercel.app. The UI language is Slovenian.

## Why this matters

This app is a job-application demo for SAFRA d.o.o. (Ljubljana), a company building its own trading platform for investment precious metals. The role is "Full-Stack Developer / Product Builder (AI-first)". The demo must show, at a glance and on closer inspection:

- strong, modern UX/UI judgement (this is the top priority)
- clean React / Next.js / TypeScript / Tailwind code
- backend skills: API routes, authentication, integrations, SQL on Postgres/Supabase
- Git, deployment and cloud basics (Vercel)
- practical use of LLM APIs, as a bonus

Every change should look like a decision a thoughtful product engineer would make, not decoration.

## Current state

- `src/lib/prices.ts`: fetches spot prices from gold-api.com (USD/oz) and USD->EUR from frankfurter.dev, ISR `revalidate: 300`, with a fallback.
- `src/app/api/prices/route.ts`: JSON endpoint.
- `src/components/Dashboard.tsx`: spot cards (gold, silver, ratio), premium calculator, portfolio (localStorage for guests, Supabase table `holdings` with RLS for signed-in users), magic-link login.
- Supabase env vars are already set on Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, plus the service role key from the Vercel integration).

## Goals

### 1. Visual identity and UX (highest priority)
- A distinctive but restrained identity: deep dark background with warm gold accents for gold, cool grey for silver. Must also look good in light mode (respect `prefers-color-scheme`, with a manual toggle).
- Clear typographic hierarchy, tabular numerals for all prices, generous spacing, consistent 8px rhythm.
- Consistent number formatting with Slovenian locale everywhere (always use thousands separators, e.g. `1.244 €`; fix the current inconsistency).
- Loading skeletons, empty states with a helpful call to action, inline validation messages, optimistic UI when adding or removing holdings, subtle transitions (respect `prefers-reduced-motion`).
- Mobile first: works perfectly at 360 px width, sticky summary on mobile.
- Accessibility: semantic HTML, labels on every input, visible focus rings, contrast WCAG AA, keyboard-operable everything.

### 2. Price history and trend
- Store one daily snapshot of spot prices in Supabase table `price_snapshots` (date, metal, usd_per_oz, usd_to_eur) via a Vercel Cron job hitting a protected route handler (`/api/cron/snapshot`, checks `CRON_SECRET`). Use the service role key only on the server.
- Show a 30-day line chart for gold and silver (lightweight, e.g. Recharts or hand-rolled SVG), with hover tooltip and the selected currency.
- Show daily change next to each price: arrow, absolute and percent change, green/red, with accessible text.
- Backfill: if the table has fewer than 2 rows, show a friendly "history is being collected" state rather than an empty chart.

### 3. Premium calculator, made more useful
- Visual gauge from "ugodno" to "drago" for the premium percentage, with typical ranges per product size explained in one line.
- Add product presets for common sizes (1/10 oz, 1/4 oz, 1/2 oz, 1 oz coins; 1 g, 5 g, 10 g, 20 g, 50 g, 100 g, 1 kg bars; silver 1 oz and 1 kg).
- Show price per gram of pure metal so users can compare products of different sizes.

### 4. Portfolio
- Edit and delete holdings, purchase date field, allocation donut (gold vs silver by value), total profit/loss over time.
- When a guest signs in, offer to move their local holdings into the cloud.
- Server-side validation of inputs with zod (no trusting the client).

### 5. Bonus: "Vprašaj asistenta" (LLM feature)
- A small panel where the user asks a question in Slovenian (e.g. "Ali je zdaj dober čas za nakup srebra?"). A server route calls an LLM API with the current prices, ratio and the user's portfolio summary as context and returns a short, neutral, educational answer that always ends with "To ni finančni nasvet."
- Only enabled when an API key env var exists; otherwise the panel is hidden. Rate-limit per user, stream the response, never send personal data beyond the portfolio summary.

### 6. Engineering quality
- Keep components small and typed; move formatting and calculations into `src/lib` with unit tests (Vitest) for price math, premium and P/L.
- `npm run lint`, `npm run build` and tests must pass.
- Update `README.md`: features, architecture diagram (Mermaid), data flow, decisions and trade-offs, how to run locally, env vars, SQL migrations in `supabase/`.
- Small, meaningful commits with clear messages.

## Constraints
- No new paid services. Free APIs only; the LLM feature is optional behind an env var.
- Do not break existing data in the `holdings` table; add migrations instead of editing the schema by hand.
- Never expose the service role key to the client.
- Keep Slovenian copy natural and short.

## Done when
- The live site looks like a polished fintech product on desktop and mobile, in dark and light mode.
- A reviewer can read the README and understand the architecture in two minutes.
- Lint, build and tests pass, and the app is deployed on Vercel.
