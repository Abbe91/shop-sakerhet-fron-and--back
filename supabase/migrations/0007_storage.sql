-- ─────────────────────────────────────────────────────────────────────────────
-- 0007_storage — storage buckets + RLS
--   drawings : PRIVATE. Production drawings. Access via signed URLs minted by server
--              actions; direct object access is admin-only.
--   media    : PUBLIC read. Media library / product imagery. Admin writes.
-- Upload validation (type/size) is enforced in the upload server action.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

insert into storage.buckets (id, name, public)
values ('drawings', 'drawings', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

-- drawings: admin-only direct access (customers use signed URLs via server actions).
create policy "drawings admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'drawings' and public.is_admin());
create policy "drawings admin write" on storage.objects
  for all to authenticated
  using (bucket_id = 'drawings' and public.is_admin())
  with check (bucket_id = 'drawings' and public.is_admin());

-- media: public read; admin write.
create policy "media public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media');
create policy "media admin write" on storage.objects
  for all to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

commit;
