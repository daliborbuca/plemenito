# Plemenito

**Live:** https://plemenito.vercel.app

Live gold and silver prices, price history, a premium calculator that tells you whether a dealer's offer is fair, and a personal precious-metals portfolio. UI in Slovenian, dark and light mode, built mobile first.

Built by Dalibor Stanojlović with Next.js 15, TypeScript, Tailwind CSS v4 and Supabase, deployed on Vercel. Developed AI-first with Claude Code.

## Features

- **Spot prices** for gold and silver per ounce, gram and kilogram, in EUR or USD, with 24-hour change
- **Price history chart** (24 h, 7 days, 30 days), hand-rolled SVG with pointer and keyboard inspection
- **Premium calculator**: enter a dealer's price, see the premium over metal value, price per gram of fine metal, and a verdict against typical ranges for that product size (silver includes 22 % Slovenian VAT)
- **Portfolio**: add, edit and remove positions, allocation donut, profit and loss. Guests keep data in the browser; after passwordless sign-in it lives in Postgres, and local positions can be moved to the cloud in one click
- **Ask the assistant** (optional): short, neutral, educational answers in Slovenian, grounded in current prices and the user's portfolio summary, via Vercel AI Gateway

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React client components]
  end
  subgraph Vercel["Next.js on Vercel"]
    Page[Server-rendered page, ISR 5 min]
    P[/api/prices/]
    H[/api/history/]
    S[/api/snapshot/]
    HO[/api/holdings/]
    A[/api/assistant/]
  end
  subgraph Supabase
    Auth[Auth, magic link]
    DB[(Postgres + RLS)]
    Cron[pg_cron every 15 min]
  end
  GA[gold-api.com] --> P
  FX[ECB via frankfurter.dev] --> P
  UI --> P & H & HO & A
  Page --> P & H
  Cron -- pg_net --> S --> DB
  H --> DB
  HO -- user JWT, RLS --> DB
  UI --> Auth
  A --> GW[Vercel AI Gateway]
```

### Data flow and decisions

- **Prices** are fetched server-side and cached with ISR (5 minutes for metals, 1 hour for FX). If a source fails, the page renders with a clear fallback notice instead of breaking.
- **History** is our own: Supabase `pg_cron` calls `/api/snapshot` every 15 minutes (plus a daily Vercel Cron as a backup). Snapshots are bucketed to 15 minutes with an upsert, so the endpoint is idempotent and safe to call repeatedly. The table is publicly readable; only the server, using the service role key, can write.
- **Holdings** go through `/api/holdings`. The route forwards the user's access token to Supabase, so Postgres row-level security decides what each user can see or change. Inputs are validated with zod on the server; product weight and metal come from a server-side catalogue, never from the client.
- **Optimistic UI**: adding, editing and removing positions update instantly and roll back if the server refuses.
- **No chart library**: the chart is ~150 lines of SVG, which keeps the bundle small and gives full control over accessibility and styling.
- **Number formatting** is custom because the Slovenian locale skips the thousands separator for four-digit numbers ("1244 €" next to "102.304 €").
- **Accessibility**: semantic landmarks, labelled inputs, visible focus rings, `aria-live` results, color never the only signal, reduced motion respected.

## Project structure

```
src/
  app/
    page.tsx                 server component, loads prices + history
    api/prices|history|snapshot|holdings|assistant
  components/                Dashboard, PriceChart, PremiumCalculator, Portfolio, Assistant, ui
  lib/
    metals.ts                product catalogue, valuation, premium, portfolio math (unit tested)
    format.ts                Slovenian number and money formatting (unit tested)
    prices.ts, history.ts    data access
    supabase(-server).ts     browser, user-scoped and admin clients
supabase/migrations/         SQL, run in order
```

## Run locally

```bash
npm install
cp .env.example .env.local   # optional, without Supabase the app runs in guest mode
npm run dev
npm test                     # vitest
```

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | auth and user-scoped queries |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | writing price snapshots |
| `CRON_SECRET` | server, optional | protects `/api/snapshot` |
| `AI_ASSISTANT_ENABLED=1`, `AI_GATEWAY_API_KEY`, `AI_MODEL` | server, optional | the assistant |

## Database

Run the files in `supabase/migrations/` in order in the Supabase SQL editor. `004` schedules the 15-minute snapshot job with `pg_cron` and `pg_net`.

Prices are informational only and not financial advice.
