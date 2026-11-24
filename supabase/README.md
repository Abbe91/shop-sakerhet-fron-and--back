# Supabase — migrations & seed

SQL migrations for shop.sakerhetab.se. **Never edit the production DB by hand** — all
schema changes go through versioned SQL files here.

## Migrations (apply in order)

| File | Contents |
|------|----------|
| `0001_foundation.sql` | extensions, `set_updated_at()`, `admin_users` + `is_admin()`, enums (`order_status`, `customer_type`, `admin_role`) |
| `0002_catalog_pricing.sql` | `models`, `model_options`, `extras`, `thickness_prices`, `price_settings`, `price_history` |
| `0003_customers_orders.sql` | `customers`, `addresses`, `carts`, `cart_items`, `orders`, `order_items`, `order_events` |
| `0004_drawings_quotes.sql` | `drawings` (versioned, approvable), `quotes`, `quote_items` |
| `0005_payments_shipping.sql` | `payments`, `invoices`, `shipments`, `shipping_rules`, `discount_codes` |
| `0006_platform.sql` | `content_pages`, `media`, `settings`, `email_templates`, `audit_log`, `webhook_events`, `rate_limits` |
| `0007_storage.sql` | storage buckets (`drawings` private, `media` public) + RLS |

**RLS is enabled on every table.** Catalog/pricing and published content/public settings
are world-readable; customers see only their own rows (via `auth.uid()`); admins are gated
by `admin_users.role` through `is_admin()`. Sensitive writes (orders, payments, events,
audit, webhooks, rate limits) go through the server (`service_role`, which bypasses RLS).

Money is stored as integer **öre** (`bigint`). The `order_status` enum mirrors
`src/lib/orders/stateMachine.ts`; the `thickness_prices` / `extras` / `price_settings`
values mirror `src/lib/pricing` `SEED_COEFFICIENTS` — keep them in sync.

## Applying (Supabase CLI)

```bash
# Local dev (spins up a local Postgres and applies migrations + seed):
supabase start
supabase db reset           # applies migrations/*.sql then seed/seed.sql

# Against a linked project (review first — never hand-edit prod):
supabase db push
psql "$DATABASE_URL" -f seed/seed.sql   # seed is optional / dev data
```

> Not yet applied to any real Supabase project — pending project provisioning and owner
> sign-off (PLAN.md §9). The app runs today without the DB: pricing falls back to
> `SEED_COEFFICIENTS` (see `src/lib/pricing/loadCoefficients.server.ts`).

## Seed

`seed/seed.sql` inserts the full catalog (models A–S, thickness prices, extras, options),
company/VAT settings, Swedish email templates, sample content, shipping rules, a discount
code, two customers, and **one sample order in every order status** (with items + events).
Idempotent where practical; the sample orders are only created when `orders` is empty.
