-- ─────────────────────────────────────────────────────────────────────────────
-- PROPOSAL — for the MAIN SITE project (sakerhetAb), for the owner to review.
-- DO NOT APPLY from the shop tooling. This file is a proposal only.
--
-- Goal: let shop.sakerhetab.se import a /designa design BY ID, read-only, as anon.
--
-- Current state (main site migrations):
--   * public.design_versions  — holds config_json (the GrilleConfig), pdf/dxf paths.
--     RLS enabled, NO permissive policies → service_role only; anon/authenticated denied.
--   * public.quote_requests   — holds design_config (sibling copy). anon has INSERT only;
--     SELECT is revoked. So anon cannot read either table today.
--
-- The shop needs ONLY the configuration JSON for a given design id (to rebuild the
-- cart/quote). The PDF/DXF live in the private 'design-files' bucket and are NOT needed
-- for import (they'd require signed URLs anyway).
--
-- RECOMMENDED: a SECURITY DEFINER function that exposes exactly one column, by
-- unguessable uuid (a capability-URL pattern) — safer than a table-wide RLS policy
-- because it cannot be used to enumerate or read anything else.
-- ─────────────────────────────────────────────────────────────────────────────

-- Option A (recommended): read-by-id RPC, anon-executable, returns only config_json.
create or replace function public.get_design_for_import(p_design_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select config_json
  from public.design_versions
  where id = p_design_id
  limit 1;
$$;

revoke all on function public.get_design_for_import(uuid) from public;
grant execute on function public.get_design_for_import(uuid) to anon, authenticated;

-- The shop would call this via the main-site anon client:
--   supabase.rpc('get_design_for_import', { p_design_id: <uuid> })

-- ─────────────────────────────────────────────────────────────────────────────
-- Option B (alternative): a narrow RLS SELECT policy on design_versions for anon.
-- Allows reading a full row by id. Broader surface than Option A (exposes pdf/dxf
-- paths too), so Option A is preferred.
--
-- create policy "anon read design by id" on public.design_versions
--   for select to anon using (true);  -- relies on id being an unguessable uuid
-- ─────────────────────────────────────────────────────────────────────────────

-- NOTE on the identifier: the shop handoff must pass the design_versions.id (uuid).
-- If instead the handoff carries the quote_requests.id, change the function to read
-- from quote_requests.design_config by that id. Confirm which id /designa will hand off.
