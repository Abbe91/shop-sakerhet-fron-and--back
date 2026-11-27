-- ─────────────────────────────────────────────────────────────────────────────
-- 0016_segments — saved marketing segments (criteria JSON) + seeded presets.
-- The segment engine (lib/marketing/segment.ts) evaluates criteria over a contact
-- projection; this table just stores named, reusable criteria.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create table public.segments (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text not null default '',
  criteria    jsonb not null default '{}'::jsonb,
  is_preset   boolean not null default false,
  created_by  uuid references public.admin_users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger segments_updated_at before update on public.segments
  for each row execute function public.set_updated_at();

alter table public.segments enable row level security;
create policy segments_admin_all on public.segments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.segments (name, description, criteria, is_preset) values
  ('Göteborgsområdet', 'Postnummer 40–47', '{"postcodePrefixes":["40","41","42","43","44","45","46","47"]}', true),
  ('Företag/BRF', 'Företagskunder', '{"type":"business"}', true),
  ('Köpt senaste 12 mån', 'Order inom 365 dagar', '{"orderedWithinDays":365}', true),
  ('Aldrig köpt', 'Inga ordrar', '{"neverOrdered":true}', true),
  ('Rådgivning utan köp', 'Rådgivning men ingen order', '{"consultationNoOrder":true}', true)
on conflict (name) do nothing;

commit;
