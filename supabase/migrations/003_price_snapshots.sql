-- Spot price history, one row per 15 minute bucket. Public read, writes only via the service role.
create table if not exists public.price_snapshots (
  bucket timestamptz primary key,
  xau_usd numeric not null check (xau_usd > 0),
  xag_usd numeric not null check (xag_usd > 0),
  usd_eur numeric not null check (usd_eur > 0),
  created_at timestamptz not null default now()
);

alter table public.price_snapshots enable row level security;

create policy "prices are public" on public.price_snapshots for select using (true);
