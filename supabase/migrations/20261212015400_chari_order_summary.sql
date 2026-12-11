alter table public.chari_account_orders
 add column if not exists order_number text check (order_number is null or char_length(btrim(order_number)) between 1 and 42),
 add column if not exists delivery_method text check (delivery_method is null or delivery_method in ('belpost','europost')),
 add column if not exists delivery_label text check (delivery_label is null or char_length(btrim(delivery_label)) between 1 and 260),
 add column if not exists total_byn numeric(12,2) check (total_byn is null or total_byn >= 0);
alter table public.chari_account_orders
 drop constraint if exists chari_account_orders_status_check,
 add constraint chari_account_orders_status_check check (status in ('current','transit','past','cancelled'));
