create table public.chari_account_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 180),
 status text not null check (status in ('current','past','cancelled')),
 placed_at timestamptz not null default now()
);
create index chari_account_orders_owner_date on public.chari_account_orders(user_id, placed_at desc, id);
alter table public.chari_account_orders enable row level security;
revoke all on public.chari_account_orders from public, anon, authenticated;
grant select on public.chari_account_orders to authenticated;
create policy chari_orders_select on public.chari_account_orders for select to authenticated using ((select auth.uid()) = user_id);
