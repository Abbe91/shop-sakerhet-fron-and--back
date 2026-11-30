-- ─────────────────────────────────────────────────────────────────────────────
-- 0018_campaign_attribution — tag orders with the campaign that drove them.
-- Set from the utm_campaign captured at landing + carried to checkout; used (together
-- with the campaign's discount code) to attribute orders/revenue to a campaign.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

alter table public.orders
  add column if not exists utm_campaign text not null default '';
create index if not exists orders_utm_campaign_idx on public.orders(utm_campaign);

commit;
