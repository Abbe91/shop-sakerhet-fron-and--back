-- ─────────────────────────────────────────────────────────────────────────────
-- 0011_consultation_uploads — private bucket for consultation photos
-- Customers may attach an optional photo of the window/wall to a consultation
-- ("Osäker?"). Uploaded via a server action (service_role) after type/size validation;
-- admins view via signed URLs. Direct anon/authenticated access is denied.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

insert into storage.buckets (id, name, public)
values ('consultation-uploads', 'consultation-uploads', false)
on conflict (id) do nothing;

-- Admin-only direct read; writes happen via service_role (bypasses RLS).
create policy "consultation uploads admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'consultation-uploads' and public.is_admin());

commit;
