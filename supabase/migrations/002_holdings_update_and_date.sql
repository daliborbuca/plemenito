-- Allow editing a position and record when it was bought.
alter table public.holdings add column if not exists purchased_on date;
alter table public.holdings add column if not exists product_id text;

create policy "own rows update" on public.holdings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
