-- =====================================================================
-- Migration 12: Private Supporting Document Storage for Resident Reports
--               Path: <user_id>/<report_type>/<filename>
--               - Owner: own folder
--               - Ketua RT, Sekretaris, Super Admin: all folders
--               - Seksi Kegiatan: SELECT only pengaduan & aspirasi
--                 (strictly blocked from tamu/warga_baru/pekerja_art KTP/KK)
-- =====================================================================

alter table public.resident_reports
  add column if not exists attachments jsonb not null default '[]'::jsonb;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-attachments',
  'report-attachments',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists report_attachments_select on storage.objects;
create policy report_attachments_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'report-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
      or (
        (select private.has_role(array['seksi_kegiatan']))
        and (storage.foldername(name))[2] in ('pengaduan', 'aspirasi')
      )
    )
  );

drop policy if exists report_attachments_insert on storage.objects;
create policy report_attachments_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'report-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists report_attachments_update on storage.objects;
create policy report_attachments_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'report-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  )
  with check (
    bucket_id = 'report-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists report_attachments_delete on storage.objects;
create policy report_attachments_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'report-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );
