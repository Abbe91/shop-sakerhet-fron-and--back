-- ─────────────────────────────────────────────────────────────────────────────
-- 0014_billing — every order gets one numbered document (kvitto/faktura) at
-- placement, numbered in a GAP-FREE series via a counter table + function. Plus
-- payment method/fee/PaymentIntent capture for the Betalningar view & Stripe links.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

-- Document fields on the invoice row (acts as receipt for private, faktura for B2B).
alter table public.invoices
  add column if not exists kind           text   not null default 'invoice'
                            check (kind in ('receipt','invoice')),
  add column if not exists ocr            text   not null default '',
  add column if not exists payment_method text   not null default '';

-- Payment attempt detail for the Betalningar table.
alter table public.payments
  add column if not exists method     text   not null default '',   -- card|klarna|swish|bankgiro|cash|invoice
  add column if not exists fee_ore     bigint not null default 0,    -- provider fee when known
  add column if not exists stripe_pi   text   not null default '';   -- PaymentIntent id, for dashboard links

-- Gap-free document numbering. A committed UPDATE…RETURNING is atomic and rolls
-- back with its transaction, so numbers are consecutive with no holes.
create table if not exists public.doc_counters (
  name  text primary key,
  value bigint not null default 0
);
insert into public.doc_counters (name, value) values ('invoice', 0)
  on conflict (name) do nothing;

-- Seed the counter past any numbers already issued by the old sequence default.
update public.doc_counters
   set value = greatest(value, coalesce((
         select max(nullif(regexp_replace(split_part(invoice_number, '-', 3), '\D', '', 'g'), '')::bigint)
         from public.invoices), 0))
 where name = 'invoice';

create or replace function public.next_invoice_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare n bigint;
begin
  update public.doc_counters set value = value + 1 where name = 'invoice' returning value into n;
  return 'F-' || to_char(now(), 'YYYY') || '-' || lpad(n::text, 6, '0');
end;
$$;

commit;
