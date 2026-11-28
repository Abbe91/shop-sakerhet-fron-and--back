-- ─────────────────────────────────────────────────────────────────────────────
-- 0017_campaigns — email campaigns + per-recipient send rows.
--   campaigns            : one marketing e-mail blast (draft → sending → sent)
--   campaign_recipients  : snapshot of who it was sent to + per-recipient status
-- Recipients are always resolved from consented, non-suppressed contacts at send.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create table public.campaigns (
  id               uuid primary key default gen_random_uuid(),
  name             text not null default 'Namnlös kampanj',
  subject          text not null default '',
  preview_text     text not null default '',
  from_email       text not null default 'info@sakerhetab.se',
  from_name        text not null default 'Säkerhetab',
  all_consented    boolean not null default false,
  segment_ids      uuid[] not null default '{}',
  template_key     text not null default '',
  blocks           jsonb not null default '[]'::jsonb,
  discount_code_id uuid references public.discount_codes(id) on delete set null,
  utm              jsonb not null default '{}'::jsonb,
  status           text not null default 'draft'
                     check (status in ('draft','scheduled','sending','sent','cancelled')),
  scheduled_at     timestamptz,
  timezone         text not null default 'Europe/Stockholm',
  sent_count       integer not null default 0,
  delivered_count  integer not null default 0,
  opened_count     integer not null default 0,
  clicked_count    integer not null default 0,
  unsub_count      integer not null default 0,
  bounced_count    integer not null default 0,
  failed_count     integer not null default 0,
  created_by       uuid references public.admin_users(id),
  sent_at          timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger campaigns_updated_at before update on public.campaigns
  for each row execute function public.set_updated_at();

create table public.campaign_recipients (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  email       citext not null,
  status      text not null default 'queued'
                check (status in ('queued','sent','delivered','opened','clicked','bounced','unsubscribed','failed')),
  message_id  text not null default '',
  error       text not null default '',
  sent_at     timestamptz,
  opened_at   timestamptz,
  clicked_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (campaign_id, email)
);
create index campaign_recipients_campaign_idx on public.campaign_recipients(campaign_id);

alter table public.campaigns enable row level security;
alter table public.campaign_recipients enable row level security;
create policy campaigns_admin_all on public.campaigns
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy campaign_recipients_admin_all on public.campaign_recipients
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

commit;
