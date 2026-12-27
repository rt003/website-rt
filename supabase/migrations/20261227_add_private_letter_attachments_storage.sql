-- =====================================================================
-- Migration 11: Private Supporting Document Storage for Letter Requests
--               (Bucket: letter-attachments + RLS strictly for Applicant,
--                Sekretaris RT, Ketua RT, and Super Admin)
-- =====================================================================

alter table public.letter_requests
  add column if not exists attachments jsonb not null default '[]'::jsonb;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'letter-attachments',
  'letter-attachments',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists letter_attachments_select on storage.objects;
create policy letter_attachments_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'letter-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists letter_attachments_insert on storage.objects;
create policy letter_attachments_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'letter-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists letter_attachments_update on storage.objects;
create policy letter_attachments_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'letter-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  )
  with check (
    bucket_id = 'letter-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists letter_attachments_delete on storage.objects;
create policy letter_attachments_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'letter-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );
