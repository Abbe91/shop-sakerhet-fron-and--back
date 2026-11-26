-- ─────────────────────────────────────────────────────────────────────────────
-- 0012_order_discount — store a redeemed discount code on the order
-- Discounts are validated and priced SERVER-SIDE at checkout (never trust the client).
-- `discount_ore` is the NET (ex-moms) reduction already reflected in total_ore/vat_ore;
-- `discount_code` records which code was applied (for receipts, audit and reporting).
-- ─────────────────────────────────────────────────────────────────────────────
begin;

alter table public.orders
  add column if not exists discount_code text   not null default '',
  add column if not exists discount_ore  bigint not null default 0 check (discount_ore >= 0);

commit;
