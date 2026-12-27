-- =====================================================================
-- Migration 10: Self-Service Resident Letter Request Biodata &
--               4-Stage Paraf Sekretaris -> TTD Ketua RT Workflow
-- =====================================================================

alter table public.letter_requests
  add column if not exists applicant_details jsonb not null default '{}'::jsonb,
  add column if not exists handover_mode text,
  add column if not exists paraf_at timestamptz,
  add column if not exists paraf_by uuid references auth.users(id) on delete set null,
  add column if not exists signed_at timestamptz,
  add column if not exists signed_by uuid references auth.users(id) on delete set null;

alter table public.letter_requests
  drop constraint if exists letter_requests_status_check;

alter table public.letter_requests
  add constraint letter_requests_status_check
  check (status in ('diajukan', 'diproses', 'menunggu_ttd', 'selesai', 'ditolak'));

alter table public.letter_requests
  drop constraint if exists letter_requests_handover_mode_check;

alter table public.letter_requests
  add constraint letter_requests_handover_mode_check
  check (handover_mode is null or handover_mode in ('ambil_bawa_ketua', 'diurus_pengurus'));

create index if not exists letter_requests_status_created_idx
  on public.letter_requests (status, created_at desc);

create index if not exists letter_requests_paraf_by_idx
  on public.letter_requests (paraf_by)
  where paraf_by is not null;

create index if not exists letter_requests_signed_by_idx
  on public.letter_requests (signed_by)
  where signed_by is not null;
