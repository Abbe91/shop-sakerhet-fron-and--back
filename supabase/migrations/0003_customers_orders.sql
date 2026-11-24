-- ─────────────────────────────────────────────────────────────────────────────
-- 0003_customers_orders — customers, addresses, carts, orders, items, events
-- Customers see only their own rows (RLS via user_id = auth.uid()); admins see all.
-- Orders/items are written server-side (service_role) after the server computes the
-- price — never trust a client price. order_events is an append-only audit trail.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

-- Customers --------------------------------------------------------------------
create table public.customers (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid unique references auth.users(id) on delete set null,
  type            public.customer_type not null default 'private',
  full_name       text not null default '',
  email           citext not null,
  phone           text not null default '',
  company_name    text not null default '',
  org_number      text not null default '' check (org_number = '' or org_number ~ '^\d{6}-?\d{4}$'),
  vat_number      text not null default '',
  invoice_terms_days integer not null default 30 check (invoice_terms_days >= 0),
  admin_notes     text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- Addresses --------------------------------------------------------------------
create table public.addresses (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  kind        text not null check (kind in ('delivery','invoice')),
  name        text not null default '',
  line1       text not null default '',
  line2       text not null default '',
  postcode    text not null default '',
  city        text not null default '',
  country     text not null default 'SE',
  phone       text not null default '',
  created_at  timestamptz not null default now()
);
create index addresses_customer_idx on public.addresses(customer_id);

-- Carts ------------------------------------------------------------------------
create table public.carts (
  id            uuid primary key default gen_random_uuid(),
  customer_id   uuid references public.customers(id) on delete cascade,
  session_token text, -- for pre-login carts, managed server-side
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger carts_updated_at before update on public.carts
  for each row execute function public.set_updated_at();

create table public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  cart_id     uuid not null references public.carts(id) on delete cascade,
  model_code  text not null references public.models(code),
  -- Full configuration snapshot (model, mått, thickness, options, lock, …).
  config      jsonb not null,
  quantity    integer not null default 1 check (quantity >= 1),
  -- Server-computed price snapshot, öre.
  unit_incl_moms_ore bigint not null check (unit_incl_moms_ore >= 0),
  unit_ex_moms_ore   bigint not null check (unit_ex_moms_ore >= 0),
  vat_rate    numeric(5,4) not null default 0.2500,
  created_at  timestamptz not null default now()
);
create index cart_items_cart_idx on public.cart_items(cart_id);

-- Orders -----------------------------------------------------------------------
create sequence if not exists public.order_number_seq;

create or replace function public.gen_order_number()
returns text
language sql
volatile
as $$
  select 'SAK-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('public.order_number_seq')::text, 6, '0');
$$;

create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  order_number    text not null unique default public.gen_order_number(),
  customer_id     uuid references public.customers(id) on delete set null,
  type            public.customer_type not null default 'private',
  status          public.order_status not null default 'draft',
  -- Snapshots so the order is self-contained even if customer/address later change.
  customer_snapshot jsonb not null default '{}'::jsonb,
  delivery_address  jsonb not null default '{}'::jsonb,
  invoice_address   jsonb not null default '{}'::jsonb,
  -- Totals, öre.
  subtotal_ore    bigint not null default 0 check (subtotal_ore >= 0),
  shipping_ore    bigint not null default 0 check (shipping_ore >= 0),
  vat_ore         bigint not null default 0 check (vat_ore >= 0),
  total_ore       bigint not null default 0 check (total_ore >= 0),
  currency        text not null default 'SEK',
  -- Legal: made-to-measure is exempt from 14-day ångerrätt; customer must accept.
  terms_accepted  boolean not null default false,
  angerratt_ack   boolean not null default false,
  reference       text not null default '',  -- business customer PO/reference
  admin_notes     text not null default '',
  placed_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index orders_customer_idx on public.orders(customer_id);
create index orders_status_idx on public.orders(status);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  model_code  text not null references public.models(code),
  config      jsonb not null,  -- full configuration snapshot
  quantity    integer not null check (quantity >= 1),
  unit_incl_moms_ore bigint not null check (unit_incl_moms_ore >= 0),
  unit_ex_moms_ore   bigint not null check (unit_ex_moms_ore >= 0),
  vat_rate    numeric(5,4) not null default 0.2500,
  line_total_ore     bigint not null check (line_total_ore >= 0),
  created_at  timestamptz not null default now()
);
create index order_items_order_idx on public.order_items(order_id);

-- Audit trail — every status change (who, when, from→to, note). Append-only.
create table public.order_events (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status   public.order_status not null,
  actor       jsonb not null default '{"kind":"system"}'::jsonb,
  note        text not null default '',
  created_at  timestamptz not null default now()
);
create index order_events_order_idx on public.order_events(order_id);

-- RLS --------------------------------------------------------------------------
alter table public.customers enable row level security;
alter table public.addresses enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;

-- Customers: own row (by user_id) or admin.
create policy customers_self_select on public.customers
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy customers_self_upsert on public.customers
  for insert to authenticated with check (user_id = auth.uid());
create policy customers_self_update on public.customers
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy customers_admin_all on public.customers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Addresses: via owning customer, or admin.
create policy addresses_owner on public.addresses
  for all to authenticated
  using (customer_id in (select id from public.customers where user_id = auth.uid()) or public.is_admin())
  with check (customer_id in (select id from public.customers where user_id = auth.uid()) or public.is_admin());

-- Carts: owner or admin (anon/pre-login carts are managed via server actions/service_role).
create policy carts_owner on public.carts
  for all to authenticated
  using (customer_id in (select id from public.customers where user_id = auth.uid()) or public.is_admin())
  with check (customer_id in (select id from public.customers where user_id = auth.uid()) or public.is_admin());
create policy cart_items_owner on public.cart_items
  for all to authenticated
  using (cart_id in (select c.id from public.carts c
           where c.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin())
  with check (cart_id in (select c.id from public.carts c
           where c.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin());

-- Orders: customer reads own; writes are server-side (service_role). Admin reads all.
create policy orders_owner_select on public.orders
  for select to authenticated
  using (customer_id in (select id from public.customers where user_id = auth.uid()) or public.is_admin());
create policy orders_admin_write on public.orders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy order_items_owner_select on public.order_items
  for select to authenticated
  using (order_id in (select o.id from public.orders o
           where o.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin());
create policy order_items_admin_write on public.order_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy order_events_owner_select on public.order_events
  for select to authenticated
  using (order_id in (select o.id from public.orders o
           where o.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin());
-- Inserts to order_events happen via service_role (bypasses RLS).

commit;
