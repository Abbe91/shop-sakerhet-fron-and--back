-- ─────────────────────────────────────────────────────────────────────────────
-- 0005_payments_shipping — payments, invoices, shipments, shipping rules, discounts
-- Money is öre. Payments carry an idempotency key for retry-safe webhook processing.
-- Invoices have their own numbering series. Customers read their own payment/invoice/
-- shipment rows via order ownership; all writes are server-side (service_role).
-- ─────────────────────────────────────────────────────────────────────────────
begin;

-- Payments ---------------------------------------------------------------------
create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  provider        text not null default 'manual',  -- manual | invoice | stripe | klarna | swish | ...
  status          text not null default 'pending'
                    check (status in ('pending','succeeded','failed','refunded','cancelled')),
  amount_ore      bigint not null check (amount_ore >= 0),
  currency        text not null default 'SEK',
  external_ref    text not null default '',
  idempotency_key text unique,
  raw             jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index payments_order_idx on public.payments(order_id);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- Invoices ---------------------------------------------------------------------
create sequence if not exists public.invoice_number_seq;
create or replace function public.gen_invoice_number()
returns text language sql volatile as $$
  select 'F-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('public.invoice_number_seq')::text, 6, '0');
$$;

create table public.invoices (
  id             uuid primary key default gen_random_uuid(),
  invoice_number text not null unique default public.gen_invoice_number(),
  order_id       uuid not null references public.orders(id) on delete cascade,
  customer_id    uuid references public.customers(id) on delete set null,
  status         text not null default 'draft'
                   check (status in ('draft','sent','paid','overdue','cancelled')),
  amount_ex_moms_ore bigint not null check (amount_ex_moms_ore >= 0),
  vat_ore        bigint not null check (vat_ore >= 0),
  amount_total_ore bigint not null check (amount_total_ore >= 0),
  currency       text not null default 'SEK',
  due_date       date,
  pdf_path       text not null default '',
  sent_at        timestamptz,
  paid_at        timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index invoices_order_idx on public.invoices(order_id);
create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- Shipments --------------------------------------------------------------------
create table public.shipments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  carrier         text not null default '',
  tracking_number text not null default '',
  label_path      text not null default '',
  status          text not null default 'pending'
                    check (status in ('pending','label_created','shipped','in_transit','delivered','returned')),
  shipped_at      timestamptz,
  delivered_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index shipments_order_idx on public.shipments(order_id);
create trigger shipments_updated_at before update on public.shipments
  for each row execute function public.set_updated_at();

-- Shipping rules (table-rate editor) -------------------------------------------
-- Grilles are heavy & large: match by weight, zone, postcode prefix and size.
create table public.shipping_rules (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  zone            text not null default '',           -- free-form zone label
  postcode_prefix text not null default '',           -- e.g. '41' matches 41xxx
  min_weight_g    integer not null default 0 check (min_weight_g >= 0),
  max_weight_g    integer,                             -- null = no upper bound
  max_length_mm   integer,
  price_ore       bigint not null check (price_ore >= 0),
  sort_order      integer not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger shipping_rules_updated_at before update on public.shipping_rules
  for each row execute function public.set_updated_at();

-- Discount codes ---------------------------------------------------------------
create table public.discount_codes (
  id            uuid primary key default gen_random_uuid(),
  code          citext not null unique,
  kind          text not null check (kind in ('percent','fixed')),
  value         integer not null check (value >= 0), -- percent (0-100) or öre for 'fixed'
  customer_scope text not null default 'any' check (customer_scope in ('any','private','business')),
  valid_from    timestamptz,
  valid_until   timestamptz,
  usage_limit   integer check (usage_limit is null or usage_limit >= 0),
  used_count    integer not null default 0 check (used_count >= 0),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint discount_percent_range check (kind <> 'percent' or value <= 100)
);
create trigger discount_codes_updated_at before update on public.discount_codes
  for each row execute function public.set_updated_at();

-- RLS --------------------------------------------------------------------------
alter table public.payments enable row level security;
alter table public.invoices enable row level security;
alter table public.shipments enable row level security;
alter table public.shipping_rules enable row level security;
alter table public.discount_codes enable row level security;

-- Customer reads own via order ownership; writes server-side (service_role); admin all.
create policy payments_owner_select on public.payments
  for select to authenticated
  using (order_id in (select o.id from public.orders o
           where o.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin());
create policy payments_admin_write on public.payments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy invoices_owner_select on public.invoices
  for select to authenticated
  using (customer_id in (select id from public.customers where user_id = auth.uid()) or public.is_admin());
create policy invoices_admin_write on public.invoices
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy shipments_owner_select on public.shipments
  for select to authenticated
  using (order_id in (select o.id from public.orders o
           where o.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin());
create policy shipments_admin_write on public.shipments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Shipping rules & discount codes: admin-managed. Quote/validation is server-side.
create policy shipping_rules_admin_all on public.shipping_rules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy discount_codes_admin_all on public.discount_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

commit;
