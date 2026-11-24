-- ─────────────────────────────────────────────────────────────────────────────
-- 0006_platform — content, media, settings, templates, audit, webhooks, rate limits
-- Editable content/settings are admin-managed; published content and public settings
-- are world-readable. Audit log, webhook events and rate limits are service_role-only.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

-- Content pages (FAQ, legal, homepage texts, banners) --------------------------
create table public.content_pages (
  slug         text primary key,
  title        text not null default '',
  body         jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  updated_by   uuid references public.admin_users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger content_pages_updated_at before update on public.content_pages
  for each row execute function public.set_updated_at();

-- Media library ----------------------------------------------------------------
create table public.media (
  id         uuid primary key default gen_random_uuid(),
  bucket     text not null default 'media',
  path       text not null,
  filename   text not null default '',
  mime_type  text not null default '',
  size_bytes bigint not null default 0,
  alt_text   text not null default '',
  created_by uuid references public.admin_users(id),
  created_at timestamptz not null default now(),
  unique (bucket, path)
);

-- Settings (company info, VAT, delivery text, installation area, bank/bankgiro) -
-- Key/value; rows flagged is_public are readable by anon (e.g. footer company info).
create table public.settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  is_public  boolean not null default false,
  updated_by uuid references public.admin_users(id),
  updated_at timestamptz not null default now()
);
create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

-- Email templates (Swedish transactional) --------------------------------------
create table public.email_templates (
  key        text primary key,  -- e.g. 'order_received', 'drawing_ready', ...
  subject    text not null default '',
  body       text not null default '',
  updated_by uuid references public.admin_users(id),
  updated_at timestamptz not null default now()
);
create trigger email_templates_updated_at before update on public.email_templates
  for each row execute function public.set_updated_at();

-- Audit log (who changed what, when) -------------------------------------------
create table public.audit_log (
  id         uuid primary key default gen_random_uuid(),
  actor      jsonb not null default '{"kind":"system"}'::jsonb,
  action     text not null,
  entity     text not null default '',
  entity_id  text not null default '',
  data       jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log(entity, entity_id);

-- Webhook events (signed, idempotent, retry-safe) ------------------------------
create table public.webhook_events (
  id                 uuid primary key default gen_random_uuid(),
  provider           text not null,
  event_type         text not null default '',
  idempotency_key    text,
  signature_verified boolean not null default false,
  payload            jsonb not null,
  status             text not null default 'received'
                       check (status in ('received','processed','failed','ignored')),
  error              text not null default '',
  processed_at       timestamptz,
  created_at         timestamptz not null default now(),
  unique (provider, idempotency_key)
);
create index webhook_events_status_idx on public.webhook_events(status);

-- Rate limits (public routes: checkout, quote, upload, login) -------------------
-- Service_role only — no RLS policies means browser roles get nothing.
create table public.rate_limits (
  bucket       text not null,   -- e.g. 'quote:<ip>'
  window_start timestamptz not null,
  count        integer not null default 0,
  primary key (bucket, window_start)
);

-- RLS --------------------------------------------------------------------------
alter table public.content_pages enable row level security;
alter table public.media enable row level security;
alter table public.settings enable row level security;
alter table public.email_templates enable row level security;
alter table public.audit_log enable row level security;
alter table public.webhook_events enable row level security;
alter table public.rate_limits enable row level security;

-- Content: published is public; admins manage.
create policy content_public_read on public.content_pages
  for select to anon, authenticated using (is_published);
create policy content_admin_write on public.content_pages
  for all to authenticated using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));

-- Settings: public rows readable by all; admins manage.
create policy settings_public_read on public.settings
  for select to anon, authenticated using (is_public);
create policy settings_admin_write on public.settings
  for all to authenticated using (public.is_admin(array['owner','admin']::public.admin_role[]))
  with check (public.is_admin(array['owner','admin']::public.admin_role[]));

-- Media & email templates: admin only.
create policy media_admin_all on public.media
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy email_templates_admin_all on public.email_templates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Audit log & webhook events: admin read only; inserts via service_role.
create policy audit_log_admin_read on public.audit_log
  for select to authenticated using (public.is_admin());
create policy webhook_events_admin_read on public.webhook_events
  for select to authenticated using (public.is_admin());

-- rate_limits: no policies → only service_role can touch it.

commit;
