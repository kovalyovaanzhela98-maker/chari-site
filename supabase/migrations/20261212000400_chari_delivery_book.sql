create table public.chari_delivery_book (
 user_id uuid primary key references auth.users(id) on delete cascade,
 addresses jsonb not null default '[]'::jsonb,
 primary_id uuid,
 revision integer not null check (revision between 1 and 2147483646),
 constraint chari_addresses_bounded check (
  case when jsonb_typeof(addresses) = 'array'
   then jsonb_array_length(addresses) <= 12 and octet_length(addresses::text) <= 12000
   else false end
 ),
 constraint chari_primary_address_valid check (
  (addresses = '[]'::jsonb and primary_id is null) or
  (primary_id is not null and addresses @> jsonb_build_array(jsonb_build_object('id', primary_id::text)))
 )
);
alter table public.chari_delivery_book enable row level security;
revoke all on public.chari_delivery_book from public, anon, authenticated;
grant select, insert, update on public.chari_delivery_book to authenticated;
create policy chari_delivery_select on public.chari_delivery_book for select to authenticated using ((select auth.uid()) = user_id);
create policy chari_delivery_insert on public.chari_delivery_book for insert to authenticated with check ((select auth.uid()) = user_id);
create policy chari_delivery_update on public.chari_delivery_book for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
