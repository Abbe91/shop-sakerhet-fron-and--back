# Deploy to Netlify

The shop is a Next.js 13 App Router app. Server actions, API routes (Stripe/Resend webhooks, the
campaign cron) and middleware run as Netlify Functions/Edge via the Next.js runtime, which Netlify
auto-detects. `netlify.toml` in the repo root pins the build command and Node version.

Supabase (DB, Auth, Storage) is already live and migrated — Netlify only runs the web app; it does
**not** touch the database. Keep the service-role key secret (server-only).

---

## 1. Connect the repo

1. Netlify → **Add new site → Import an existing project → GitHub**.
2. Pick **`Abbe91/shop-sakerhet-fron-and--back`**, branch **`main`**.
3. Build settings are auto-detected from `netlify.toml`:
   - Build command: `npm run build`
   - Node version: `20`
   - Publish/output: handled by the Next.js runtime (leave blank).
4. Don't deploy yet — add the environment variables first (next step), otherwise the first build
   will succeed but the live site can't reach Supabase/Stripe.

## 2. Environment variables

Netlify → Site → **Settings → Environment variables**. Add these (values from your local
`.env.local`; never commit them). `NEXT_PUBLIC_*` are exposed to the browser by design.

**Required — Supabase (shop project `yckdcxmdkkuxqgoewkuv`):**
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`  ← secret, server-only

**Required — site URL (used for e-mail links, Stripe redirects, unsubscribe links):**
- `SITE_URL` = your final shop URL, e.g. `https://shop.sakerhetab.se`
  (until the custom domain is live you can leave it unset — the code falls back to Netlify's
  auto `URL`; set it once the domain is attached and redeploy.)

**Payments — Stripe (test now, live later):**
- `STRIPE_SECRET_KEY`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- `STRIPE_WEBHOOK_SECRET`  ← see step 5; use the **production** endpoint's `whsec_`, not the CLI one.

**E-mail — Resend (optional; dev-logs if unset):**
- `RESEND_API_KEY`
- `EMAIL_FROM` = `Säkerhetab <info@sakerhetab.se>`
- `ADMIN_NOTIFY_EMAIL` = `info@sakerhetab.se`
- `RESEND_WEBHOOK_SECRET`  ← for campaign open/click/bounce stats (step 5)

**Campaign scheduler (optional):**
- `CRON_SECRET`  ← any long random string; see step 6.

**Only if you wire /designa import from the main site (optional):**
- `MAIN_SITE_SUPABASE_URL`, `MAIN_SITE_SUPABASE_ANON_KEY`

> Not needed at runtime (local tooling only): `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`.

Then trigger a deploy (**Deploys → Trigger deploy → Deploy site**).

## 3. Verify the first deploy

- Open the Netlify URL (`https://<your-site>.netlify.app`). Storefront + `/admin/login` should load.
- Log in to `/admin` with your owner account. If data loads, Supabase env is correct.

## 4. Custom domain (one.com)

Attach your domain in Netlify, then point DNS at one.com.

1. Netlify → Site → **Domain management → Add a domain** → enter e.g. `shop.sakerhetab.se`.
2. At **one.com** (DNS settings for the domain) add the record Netlify shows:
   - **Subdomain** (`shop.sakerhetab.se`): a `CNAME` record → `<your-site>.netlify.app`.
   - **Apex/root** (`sakerhetab.se`): an `A` record → `75.2.60.5` (Netlify's load balancer), or an
     `ALIAS`/`ANAME` → `<your-site>.netlify.app` if one.com supports it.
3. Wait for DNS to propagate; Netlify auto-provisions HTTPS (Let's Encrypt).
4. Set `SITE_URL` to the final `https://…` domain and **redeploy** so e-mail/Stripe/unsubscribe links
   use the real domain.

## 5. Webhooks (after the domain is live)

**Stripe** (Dashboard → Developers → Webhooks → Add endpoint):
- URL: `https://<domain>/api/webhooks/stripe`
- Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`, `payment_intent.succeeded`,
  `payment_intent.payment_failed`, `charge.refunded` (expired/canceled optional).
- Copy the endpoint's **Signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET` and redeploy.

**Resend** (for real sends + campaign stats):
- Verify the `sakerhetab.se` domain in Resend (add the SPF/DKIM records at one.com), set `RESEND_API_KEY`.
- Add a webhook → `https://<domain>/api/webhooks/resend`, put its signing secret in
  `RESEND_WEBHOOK_SECRET`.
- Until configured, all e-mail is logged (dev mode), not sent.

## 6. Scheduled campaigns (optional)

"Skicka nu" works without this; only *scheduled* campaigns need a trigger.
- Set `CRON_SECRET` to a long random string.
- Option A — **Netlify Scheduled Functions**: add a small scheduled function that `POST`s to
  `https://<domain>/api/cron/campaigns` with header `Authorization: Bearer <CRON_SECRET>` every ~5 min.
- Option B — **Supabase pg_cron + pg_net** or any external cron hitting the same endpoint.

## Notes

- The Netlify Next.js runtime turns server code into functions automatically — no manual function
  config needed for the webhook/cron routes.
- If a build fails fetching Google Fonts (Inter) it's a transient network blip — retry the deploy.
- `.env*` is gitignored; only `.env.example` (placeholders) is in the repo. Set real values only in
  Netlify's environment variables.
