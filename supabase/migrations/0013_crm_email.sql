-- ─────────────────────────────────────────────────────────────────────────────
-- 0013_crm_email — CRM interactions + email send log
--   crm_interactions : admin-logged touchpoints per customer (note/call/email/
--                       meeting/follow-up), e-mail-keyed so they join the same
--                       customer timeline as orders/quotes (customers are deduped
--                       by e-mail). Admin-managed.
--   email_messages    : a log of every transactional/CRM e-mail we send (who, what,
--                       status), for the E-post log and the customer timeline.
--                       Inserts happen via service_role; admins read.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create table public.crm_interactions (
  id           uuid primary key default gen_random_uuid(),
  customer_id  uuid references public.customers(id) on delete set null,
  email        citext not null,
  type         text not null default 'note'
                 check (type in ('note','call','email','meeting','follow_up')),
  body         text not null default '',
  follow_up_at timestamptz,
  created_by   uuid references public.admin_users(id),
  created_at   timestamptz not null default now()
);
create index crm_interactions_email_idx on public.crm_interactions(email);
create index crm_interactions_customer_idx on public.crm_interactions(customer_id);

create table public.email_messages (
  id           uuid primary key default gen_random_uuid(),
  to_email     citext not null,
  subject      text not null default '',
  body         text not null default '',
  template_key text not null default '',
  customer_id  uuid references public.customers(id) on delete set null,
  order_id     uuid references public.orders(id) on delete set null,
  provider     text not null default '',
  status       text not null default 'sent' check (status in ('sent','failed')),
  error        text not null default '',
  created_at   timestamptz not null default now()
);
create index email_messages_to_idx on public.email_messages(to_email);
create index email_messages_created_idx on public.email_messages(created_at desc);

alter table public.crm_interactions enable row level security;
alter table public.email_messages enable row level security;

-- CRM interactions: admin-managed.
create policy crm_interactions_admin_all on public.crm_interactions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Email log: admin read; inserts via service_role (bypasses RLS).
create policy email_messages_admin_read on public.email_messages
  for select to authenticated using (public.is_admin());

commit;
