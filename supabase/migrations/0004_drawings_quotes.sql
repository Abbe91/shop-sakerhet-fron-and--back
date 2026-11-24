-- ─────────────────────────────────────────────────────────────────────────────
-- 0004_drawings_quotes — production drawings (versioned, customer-approved) + quotes
-- Drawings live in a PRIVATE storage bucket; access is via signed URLs. Approval is
-- performed through a server action (service_role) that also writes an order_event.
-- Quotes cover models K/S and out-of-range configs, incl. designs imported from
-- /designa (by design id). Admin prices a quote and converts it to an order.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create table public.drawings (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  version       integer not null check (version >= 1),
  file_path     text not null,        -- path in the private 'drawings' bucket
  status        text not null default 'draft'
                  check (status in ('draft','sent_for_approval','approved','changes_requested')),
  change_comment text not null default '',
  approved_at   timestamptz,
  approved_by   uuid references public.customers(id),
  created_by    uuid references public.admin_users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (order_id, version)
);
create index drawings_order_idx on public.drawings(order_id);
create trigger drawings_updated_at before update on public.drawings
  for each row execute function public.set_updated_at();

-- Quotes -----------------------------------------------------------------------
create sequence if not exists public.quote_number_seq;
create or replace function public.gen_quote_number()
returns text language sql volatile as $$
  select 'OFF-' || to_char(now(), 'YYYY') || '-' ||
         lpad(nextval('public.quote_number_seq')::text, 6, '0');
$$;

create table public.quotes (
  id            uuid primary key default gen_random_uuid(),
  quote_number  text not null unique default public.gen_quote_number(),
  customer_id   uuid references public.customers(id) on delete set null,
  status        text not null default 'new'
                  check (status in ('new','priced','sent','accepted','converted','declined','expired')),
  source        text not null default 'shop'
                  check (source in ('shop','configurator','designer')),
  -- When source = 'designer', the id of the design in the shared Supabase project.
  design_ref    text not null default '',
  -- Contact (for quotes without an account).
  name          text not null default '',
  email         citext not null,
  phone         text not null default '',
  company_name  text not null default '',
  org_number    text not null default '',
  message       text not null default '' check (char_length(message) <= 5000),
  -- Admin-set price (öre) once quoted.
  price_incl_moms_ore bigint check (price_incl_moms_ore is null or price_incl_moms_ore >= 0),
  price_ex_moms_ore   bigint check (price_ex_moms_ore is null or price_ex_moms_ore >= 0),
  valid_until   date,
  converted_order_id uuid references public.orders(id) on delete set null,
  admin_notes   text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index quotes_customer_idx on public.quotes(customer_id);
create index quotes_status_idx on public.quotes(status);
create trigger quotes_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

create table public.quote_items (
  id          uuid primary key default gen_random_uuid(),
  quote_id    uuid not null references public.quotes(id) on delete cascade,
  model_code  text references public.models(code),
  config      jsonb not null default '{}'::jsonb,
  quantity    integer not null default 1 check (quantity >= 1),
  note        text not null default '',
  created_at  timestamptz not null default now()
);
create index quote_items_quote_idx on public.quote_items(quote_id);

-- RLS --------------------------------------------------------------------------
alter table public.drawings enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;

-- Drawings: customer reads drawings for their own orders; all writes via service_role.
create policy drawings_owner_select on public.drawings
  for select to authenticated
  using (order_id in (select o.id from public.orders o
           where o.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin());
create policy drawings_admin_write on public.drawings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Quotes: customer reads own; admin all. Anonymous quote submissions are inserted via
-- a rate-limited server action using service_role.
create policy quotes_owner_select on public.quotes
  for select to authenticated
  using (customer_id in (select id from public.customers where user_id = auth.uid()) or public.is_admin());
create policy quotes_admin_write on public.quotes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy quote_items_owner_select on public.quote_items
  for select to authenticated
  using (quote_id in (select q.id from public.quotes q
           where q.customer_id in (select id from public.customers where user_id = auth.uid()))
         or public.is_admin());
create policy quote_items_admin_write on public.quote_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

commit;
