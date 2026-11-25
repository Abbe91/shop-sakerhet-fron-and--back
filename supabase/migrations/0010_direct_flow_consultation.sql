-- ─────────────────────────────────────────────────────────────────────────────
-- 0010_direct_flow_consultation — direct-purchase spec confirmation + consultation path
--  • orders: store the customer's measurement/spec confirmation (timestamp + IP)
--  • customers: per-customer invoice (30 days) enablement for B2B
--  • quotes: add kind ('quote' | 'consultation') + consultation fields + secure confirm
--    token; broaden the status set to cover the consultation pipeline
-- ─────────────────────────────────────────────────────────────────────────────
begin;

alter table public.orders
  add column if not exists spec_confirmed_at timestamptz,
  add column if not exists spec_confirmed_ip text not null default '';

alter table public.customers
  add column if not exists invoice_enabled boolean not null default false;

alter table public.quotes
  add column if not exists kind text not null default 'quote',
  add column if not exists preferred_contact_time text not null default '',
  add column if not exists photo_url text not null default '',
  add column if not exists confirm_token uuid not null default gen_random_uuid(),
  add column if not exists spec_confirmed_at timestamptz,
  add column if not exists spec_confirmed_ip text not null default '';

alter table public.quotes drop constraint if exists quotes_kind_check;
alter table public.quotes add constraint quotes_kind_check check (kind in ('quote', 'consultation'));

-- Broaden the status set: original quote statuses + consultation pipeline.
alter table public.quotes drop constraint if exists quotes_status_check;
alter table public.quotes add constraint quotes_status_check check (
  status in (
    'new', 'priced', 'sent', 'accepted', 'converted', 'declined', 'expired',  -- quote
    'contacted', 'agreed', 'awaiting_payment', 'paid', 'closed'                -- consultation
  )
);

commit;
