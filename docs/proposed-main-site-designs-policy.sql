-- ─────────────────────────────────────────────────────────────────────────────
-- FINAL PROPOSAL — for the MAIN SITE project (sakerhetAb). Apply YOURSELF.
-- DO NOT run from the shop tooling. Reviewed against the main site code (read-only).
--
-- WHAT /designa SAVES AND HANDS OFF
--   The submit-design-quote route inserts a public.quote_requests row and reads back
--   its id:  quoteId = quote_requests.id  (type: uuid).
--   The grille geometry is written to public.design_versions:
--     design_versions.quote_id   uuid  → references quote_requests(id)
--     design_versions.version    int   (UNIQUE per quote; admin edits add versions)
--     design_versions.config_json jsonb  ← the geometry (GrilleConfig)
--   Customer PII (name/email/phone) lives in quote_requests, NOT in design_versions.
--   Today /designa does NOT expose this id to the shop — to hand off, the main site
--   would return quoteId from the submit route and build a link such as
--   https://shop.sakerhetab.se/offert?design=<quote_requests.id>. (Separate main-site
--   change you control; this RPC only enables the read.)
--
-- THE RPC — meets every requirement:
--   • returns a SINGLE design by uuid only (latest version); no listing/enumeration
--   • SECURITY DEFINER with a fixed, empty search_path (all objects fully-qualified)
--   • returns ONLY geometry (design_versions.config_json) — no name/email/phone
--   • callable by anon
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.get_design_geometry(p_quote_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select dv.config_json
  from public.design_versions dv
  where dv.quote_id = p_quote_id
  order by dv.version desc
  limit 1;
$$;

-- Least privilege: only anon/authenticated may execute; nobody may do anything else.
revoke all on function public.get_design_geometry(uuid) from public;
grant execute on function public.get_design_geometry(uuid) to anon, authenticated;

-- The shop calls it via the MAIN-SITE anon client (read-only):
--   const { data } = await mainSite.rpc('get_design_geometry', { p_quote_id: <uuid> });
--   // data === the GrilleConfig geometry (jsonb), or null if the id is unknown.
--
-- Security notes:
--   • The uuid is unguessable (capability pattern); the function cannot list or enumerate.
--   • config_json contains only the grille design (sizing, pattern, finish, mounting),
--     never contact details — those stay in quote_requests, which remains anon-denied.
--   • STABLE + SECURITY DEFINER + empty search_path + fully-qualified public.design_versions.
--
-- ALTERNATIVE: if you prefer to key on a specific design_versions.id instead of the
-- quote id, change the predicate to `where dv.id = p_design_version_id` (drop ORDER/LIMIT).
