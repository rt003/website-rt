-- =====================================================================
-- Migration 13: Resident Reports Official Response Audit &
--               Citizen Completion Feedback / Follow-up Confirmation
-- =====================================================================

alter table public.resident_reports
  add column if not exists responded_at timestamptz,
  add column if not exists responded_by uuid references auth.users(id) on delete set null,
  add column if not exists responded_by_name text,
  add column if not exists responded_by_role text,
  add column if not exists citizen_feedback_status text,
  add column if not exists citizen_feedback_note text,
  add column if not exists citizen_feedback_at timestamptz;

alter table public.resident_reports
  drop constraint if exists resident_reports_citizen_feedback_status_check;

alter table public.resident_reports
  add constraint resident_reports_citizen_feedback_status_check
  check (
    citizen_feedback_status is null
    or citizen_feedback_status in ('sesuai', 'perlu_tindak_lanjut')
  );

create index if not exists resident_reports_responded_by_idx
  on public.resident_reports (responded_by)
  where responded_by is not null;

-- Guard trigger so citizens can ONLY submit their own feedback on completed reports
-- without tampering with official admin response fields
create or replace function private.guard_resident_report_citizen_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  is_handler boolean;
begin
  is_handler :=
    private.has_role(array['ketua_rt', 'sekretaris'])
    or (
      private.has_role(array['seksi_kegiatan'])
      and old.report_type in ('aspirasi', 'pengaduan')
    );

  if is_handler then
    return new;
  end if;

  -- Non-handler (citizen owner) must only submit feedback on completed reports
  if old.status <> 'selesai' then
    raise exception 'Konfirmasi warga hanya dapat dikirim setelah laporan berstatus Selesai.';
  end if;

  if new.user_id is distinct from old.user_id
     or new.household_id is distinct from old.household_id
     or new.report_type is distinct from old.report_type
     or new.reporter_name is distinct from old.reporter_name
     or new.house_address is distinct from old.house_address
     or new.subject is distinct from old.subject
     or new.details is distinct from old.details
     or new.start_date is distinct from old.start_date
     or new.end_date is distinct from old.end_date
     or new.attachments is distinct from old.attachments
     or new.admin_response is distinct from old.admin_response
     or new.responded_at is distinct from old.responded_at
     or new.responded_by is distinct from old.responded_by
     or new.responded_by_name is distinct from old.responded_by_name
     or new.responded_by_role is distinct from old.responded_by_role
  then
    raise exception 'Warga tidak diizinkan mengubah data inti atau tanggapan resmi pengurus.';
  end if;

  new.citizen_feedback_at := now();

  if new.citizen_feedback_status = 'perlu_tindak_lanjut' then
    new.status := 'ditinjau';
  else
    new.status := old.status;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_resident_report_citizen_update on public.resident_reports;
create trigger trg_guard_resident_report_citizen_update
  before update on public.resident_reports
  for each row execute function private.guard_resident_report_citizen_update();

-- Allow citizen owner to update ONLY their completed report for feedback confirmation
drop policy if exists resident_reports_update on public.resident_reports;
create policy resident_reports_update on public.resident_reports
  for update to authenticated
  using (
    (select private.has_role(array['ketua_rt', 'sekretaris']))
    or (
      (select private.has_role(array['seksi_kegiatan']))
      and report_type in ('aspirasi', 'pengaduan')
    )
    or (
      user_id = (select auth.uid())
      and status = 'selesai'
    )
  )
  with check (
    (select private.has_role(array['ketua_rt', 'sekretaris']))
    or (
      (select private.has_role(array['seksi_kegiatan']))
      and report_type in ('aspirasi', 'pengaduan')
    )
    or (
      user_id = (select auth.uid())
      and status in ('selesai', 'ditinjau')
    )
  );
