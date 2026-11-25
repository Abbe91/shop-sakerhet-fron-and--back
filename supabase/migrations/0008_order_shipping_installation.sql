-- ─────────────────────────────────────────────────────────────────────────────
-- 0008_order_shipping_installation — order-level shipping method + installation
-- Installation (site visit) is a Gothenburg-only service chosen at checkout by the
-- delivery postcode. All öre amounts on orders are EX moms except total_ore (incl);
-- vat_ore is the all-in VAT (grilles + shipping + installation).
-- ─────────────────────────────────────────────────────────────────────────────
begin;

alter table public.orders
  add column if not exists shipping_method   text   not null default '',
  add column if not exists installation_ore  bigint not null default 0 check (installation_ore >= 0),
  add column if not exists installation_opted boolean not null default false;

commit;
