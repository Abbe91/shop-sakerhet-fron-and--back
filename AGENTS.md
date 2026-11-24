# Säkerhetab shop — agent rules

## Stack is pinned to match the main site

This project is **deliberately pinned to Next.js 13.5.1 + React 18.2 + Tailwind 3.3.3**,
exactly matching the main site (`E:\Github\sakerhetAB`), so its pricing and configurator
code can be reused without a port. See `docs/AUDIT.md` and `docs/PLAN.md`.

> Note: the repo was originally scaffolded on Next 16.3.5, whose `next dev` auto-writes a
> "This is NOT the Next.js you know" block into this file (via
> `node_modules/next/dist/server/lib/generate-agent-files.js`). That generator does **not**
> exist in Next 13, so this file is now hand-maintained. If you ever see that auto-generated
> block reappear, it means the Next version was bumped back to 16 — don't just delete it;
> reconcile the version decision first (the pin to 13.5.1 is intentional).

## Working rules (from the mission brief)

- All money is integer **öre**, SEK, VAT per line — never floats. Use `src/lib/money.ts`.
- Server-side pricing only; never trust a price from the client.
- RLS on every Supabase table; validate with Zod at every boundary.
- No hard-coded UI copy — strings live in `src/lib/i18n`. No hard-coded company/pricing
  values — they live in config/DB (`src/lib/config`, later the `settings`/pricing tables).
- Never edit the main site repo (`E:\Github\sakerhetAB`); it is read-only reference.
- Anything mocked or deferred: mark `// TODO(sakerhetab):` and list it in `docs/TODO.md`.
- Feature branch per phase; nothing to `main` without the owner's OK.
