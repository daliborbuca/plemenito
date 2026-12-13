-- Run once in Supabase: SQL Editor -> New query -> paste -> Run

create table if not exists public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  metal text not null check (metal in ('XAU', 'XAG')),
  label text not null,
  grams numeric not null check (grams > 0),
  quantity integer not null check (quantity > 0),
  purchase_total_eur numeric not null check (purchase_total_eur >= 0),
  created_at timestamptz not null default now()
);

alter table public.holdings enable row level security;

-- Every user sees and changes only their own rows
create policy "own rows select" on public.holdings
  for select using (auth.uid() = user_id);
create policy "own rows insert" on public.holdings
  for insert with check (auth.uid() = user_id);
create policy "own rows delete" on public.holdings
  for delete using (auth.uid() = user_id);
