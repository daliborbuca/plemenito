# Plemenito

Live gold and silver prices, a premium calculator and a simple precious-metals portfolio.
Built with Next.js (App Router), TypeScript, Tailwind CSS and Supabase.

## Features

- Live spot prices for gold (XAU) and silver (XAG) per ounce, gram and kilogram, in EUR or USD, refreshed every 5 minutes
- Gold/silver ratio
- Premium calculator: how much a coin or bar costs above its metal value
- Portfolio with current value and profit/loss. Guests are saved in the browser; signed-in users (email magic link) are saved in Supabase with row-level security

## Data sources

- Spot prices: gold-api.com (USD per troy ounce)
- USD/EUR rate: European Central Bank via frankfurter.dev
- Server-side fetching with ISR caching (`revalidate: 300`) and a fallback so the page never breaks if a source is down

## Run locally

```bash
npm install
npm run dev
```

## Optional: Supabase (cloud portfolio + login)

1. Create a project on supabase.com
2. Run `supabase/schema.sql` in the SQL editor
3. Add to `.env.local` (and to Vercel environment variables):

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

4. In Supabase, Authentication > URL configuration: set the Site URL to your Vercel domain

Without these variables the app runs in guest mode.

Author: Dalibor Stanojlović
