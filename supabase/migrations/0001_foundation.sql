-- ─────────────────────────────────────────────────────────────────────────────
-- 0001_foundation — extensions, shared helpers, admin roles, enums
-- shop.sakerhetab.se. RLS is enabled on every table (see later migrations).
-- Money is stored as integer öre (bigint), currency SEK. Never floats.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create extension if not exists "pgcrypto";   -- gen_random_uuid()
create extension if not exists "citext";      -- case-insensitive email

-- updated_at auto-touch trigger ------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Admin users & roles ----------------------------------------------------------
-- Roles: owner (all), admin (all day-to-day), production (production view only),
-- support (read + customer comms). Permissions are enforced server-side; RLS uses
-- these rows to gate admin access to data.
create type public.admin_role as enum ('owner', 'admin', 'production', 'support');

create table public.admin_users (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       citext not null unique,
  full_name   text not null default '',
  role        public.admin_role not null default 'support',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger admin_users_updated_at before update on public.admin_users
  for each row execute function public.set_updated_at();

-- Is the current user an active admin (optionally of one of the given roles)?
-- SECURITY DEFINER so it can read admin_users under RLS without recursion.
create or replace function public.is_admin(required_roles public.admin_role[] default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users a
    where a.id = auth.uid()
      and a.is_active
      and (required_roles is null or a.role = any(required_roles))
  );
$$;

alter table public.admin_users enable row level security;

-- Admins can see the admin roster; only owners/admins can modify it.
create policy admin_users_select on public.admin_users
  for select to authenticated using (public.is_admin());
create policy admin_users_write on public.admin_users
  for all to authenticated
  using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));

-- Order status enum — mirrors src/lib/orders/stateMachine.ts exactly.
create type public.order_status as enum (
  'draft',
  'placed',
  'drawing_in_progress',
  'awaiting_customer_approval',
  'approved',
  'awaiting_payment',
  'paid',
  'invoiced',
  'in_production',
  'ready_to_ship',
  'shipped',
  'delivered',
  'completed',
  'cancelled',
  'refunded',
  'on_hold'
);

create type public.customer_type as enum ('private', 'business');

commit;
