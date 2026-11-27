-- ─────────────────────────────────────────────────────────────────────────────
-- 0015_marketing — Kampanjer checkpoint A: subscribers + GDPR consent proof.
--   marketing_contacts       : one row per e-mail (subscriber store, may be a customer)
--   marketing_consent_events : append-only proof trail (never updated/deleted in flow)
-- Marketing e-mail only ever goes to consent_status='subscribed' & not suppressed.
-- Transactional e-mail is unaffected by any of this.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create extension if not exists pgcrypto;

create table public.marketing_contacts (
  id                   uuid primary key default gen_random_uuid(),
  email                citext not null unique,
  name                 text not null default '',
  customer_id          uuid references public.customers(id) on delete set null,
  consent_status       text not null default 'none'
                         check (consent_status in ('none','pending','subscribed','unsubscribed')),
  consent_source       text not null default '',   -- checkout|account|consultation|footer|manual|import
  consent_at           timestamptz,
  consent_ip           text not null default '',
  consent_text_version text not null default '',
  soft_optin           boolean not null default false,
  double_optin_token   text,
  confirmed_at         timestamptz,
  unsubscribed_at      timestamptz,
  unsubscribe_token    text not null default encode(gen_random_bytes(16), 'hex'),
  suppressed           boolean not null default false,
  suppression_reason   text not null default '',
  tags                 text[] not null default '{}',
  city                 text not null default '',
  postcode             text not null default '',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create unique index marketing_contacts_unsub_token_idx on public.marketing_contacts(unsubscribe_token);
create index marketing_contacts_status_idx on public.marketing_contacts(consent_status);
create trigger marketing_contacts_updated_at before update on public.marketing_contacts
  for each row execute function public.set_updated_at();

create table public.marketing_consent_events (
  id           uuid primary key default gen_random_uuid(),
  email        citext not null,
  type         text not null
                 check (type in ('subscribe','confirm','unsubscribe','soft_optin','import','resubscribe','suppress')),
  source       text not null default '',
  ip           text not null default '',
  text_version text not null default '',
  actor        jsonb not null default '{"kind":"system"}'::jsonb,
  created_at   timestamptz not null default now()
);
create index marketing_consent_events_email_idx on public.marketing_consent_events(email);

alter table public.marketing_contacts enable row level security;
alter table public.marketing_consent_events enable row level security;

-- Admin-managed; public consent writes happen via server actions (service role).
create policy marketing_contacts_admin_all on public.marketing_contacts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy marketing_consent_events_admin_read on public.marketing_consent_events
  for select to authenticated using (public.is_admin());

commit;
