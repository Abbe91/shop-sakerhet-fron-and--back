-- ─────────────────────────────────────────────────────────────────────────────
-- 0002_catalog_pricing — models, options, thickness prices, extras, price settings
-- Prices are PUBLIC (customers must see them): anon/authenticated may SELECT active
-- rows. Only admins may write. Every price change is recorded in price_history.
-- All money is integer öre (bigint). Keep codes in sync with src/lib/pricing.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

-- Models -----------------------------------------------------------------------
-- A Rutor, B Liggande, C Stående, D Runtnät fyrkant (all configurable w/ direct price),
-- K Egendesignat + S Smidesgaller (quote-only). S is the only welded model.
create table public.models (
  code           text primary key check (code ~ '^[A-Z]$'),
  name           text not null,
  slug           text not null unique,
  short_desc     text not null default '',
  description    text not null default '',
  hero_image     text not null default '',
  min_width_mm   integer not null default 200 check (min_width_mm >= 100),
  max_width_mm   integer not null default 3000 check (max_width_mm <= 10000),
  min_height_mm  integer not null default 200 check (min_height_mm >= 100),
  max_height_mm  integer not null default 2600 check (max_height_mm <= 10000),
  openable_allowed boolean not null default true,
  is_welded      boolean not null default false,   -- S only
  requires_quote boolean not null default false,   -- K, S
  sort_order     integer not null default 0,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint models_size_order check (max_width_mm > min_width_mm and max_height_mm > min_height_mm)
);
create trigger models_updated_at before update on public.models
  for each row execute function public.set_updated_at();

-- Extras / add-ons -------------------------------------------------------------
-- `code` must be one of the AddOnId values in src/lib/pricing/types.ts.
create table public.extras (
  code        text primary key,
  label       text not null,
  description text not null default '',
  category    text not null check (category in ('surface','hinge','lock','mounting')),
  cost_ore    bigint not null check (cost_ore >= 0),
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger extras_updated_at before update on public.extras
  for each row execute function public.set_updated_at();

-- Per-model allowed options (hinge sides, lock types), each priced via an extra.
create table public.model_options (
  id          uuid primary key default gen_random_uuid(),
  model_code  text not null references public.models(code) on delete cascade,
  kind        text not null check (kind in ('hinge_side','lock_type')),
  value       text not null, -- hinge_side: top|bottom|left|right ; lock_type: cylinder|padlock
  extra_code  text references public.extras(code),
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (model_code, kind, value)
);

-- Steel price per m² per thickness (excl. moms), in öre.
create table public.thickness_prices (
  thickness_mm    smallint primary key check (thickness_mm in (4,6,8,10,12)),
  cost_per_m2_ore bigint not null check (cost_per_m2_ore >= 0),
  is_derived      boolean not null default false, -- true for values not yet confirmed by Peter
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger thickness_prices_updated_at before update on public.thickness_prices
  for each row execute function public.set_updated_at();

-- Global pricing settings — single row (id is always true).
create table public.price_settings (
  id           boolean primary key default true check (id),
  tb           numeric(5,4) not null default 0.5000 check (tb >= 0 and tb < 1),
  vat_rate     numeric(5,4) not null default 0.2500 check (vat_rate >= 0),
  round_to_ore integer not null default 1000 check (round_to_ore >= 1),
  currency     text not null default 'SEK',
  updated_at   timestamptz not null default now()
);
create trigger price_settings_updated_at before update on public.price_settings
  for each row execute function public.set_updated_at();

-- Append-only price change log.
create table public.price_history (
  id         uuid primary key default gen_random_uuid(),
  changed_at timestamptz not null default now(),
  changed_by uuid references public.admin_users(id),
  entity     text not null,     -- 'thickness_prices' | 'extras' | 'price_settings'
  entity_ref text not null,     -- e.g. '8' (thickness) or 'las' (extra code)
  old_value  jsonb,
  new_value  jsonb,
  note       text not null default ''
);

-- RLS --------------------------------------------------------------------------
alter table public.models enable row level security;
alter table public.extras enable row level security;
alter table public.model_options enable row level security;
alter table public.thickness_prices enable row level security;
alter table public.price_settings enable row level security;
alter table public.price_history enable row level security;

-- Public read of active catalog/pricing.
create policy models_public_read on public.models
  for select to anon, authenticated using (is_active);
create policy extras_public_read on public.extras
  for select to anon, authenticated using (is_active);
create policy model_options_public_read on public.model_options
  for select to anon, authenticated using (is_active);
create policy thickness_public_read on public.thickness_prices
  for select to anon, authenticated using (is_active);
create policy price_settings_public_read on public.price_settings
  for select to anon, authenticated using (true);

-- Admin writes.
create policy models_admin_write on public.models
  for all to authenticated using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));
create policy extras_admin_write on public.extras
  for all to authenticated using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));
create policy model_options_admin_write on public.model_options
  for all to authenticated using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));
create policy thickness_admin_write on public.thickness_prices
  for all to authenticated using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));
create policy price_settings_admin_write on public.price_settings
  for all to authenticated using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));

-- Price history: admin read only; inserts happen via service_role (bypasses RLS).
create policy price_history_admin_read on public.price_history
  for select to authenticated using (public.is_admin());

commit;
