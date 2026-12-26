-- =====================================================================
-- Migration 09: Secretariat Module Tables
--   1. public.official_letters (Buku Agenda Surat Keluar & Cetak PDF)
--   2. public.performance_reports (Laporan Kinerja Bulanan Kecamatan)
-- =====================================================================

create table if not exists public.official_letters (
  id uuid primary key default gen_random_uuid(),
  letter_code text not null check (letter_code in ('SP', 'KET', 'SE', 'UND', 'KEP')),
  seq_number integer not null check (seq_number > 0),
  letter_year integer not null check (letter_year >= 2020 and letter_year <= 2100),
  letter_number text not null unique,
  letter_date date not null default current_date,
  template_type text not null
    check (template_type in ('surat_pengantar', 'surat_keterangan', 'surat_kematian', 'surat_edaran', 'surat_undangan', 'surat_keputusan')),
  subject text not null,
  recipient_name text,
  recipient_nik text,
  recipient_gender text,
  recipient_birth_info text,
  recipient_religion text,
  recipient_occupation text,
  recipient_address text,
  content text not null,
  extra_meta jsonb not null default '{}'::jsonb,
  linked_request_id uuid references public.letter_requests(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists official_letters_code_year_idx
  on public.official_letters (letter_code, letter_year desc, seq_number desc);
create index if not exists official_letters_date_idx
  on public.official_letters (letter_date desc);
create index if not exists official_letters_request_idx
  on public.official_letters (linked_request_id);
create index if not exists official_letters_created_by_idx
  on public.official_letters (created_by);

drop trigger if exists trg_official_letters_updated_at on public.official_letters;
create trigger trg_official_letters_updated_at
  before update on public.official_letters
  for each row execute function private.set_updated_at();

alter table public.official_letters enable row level security;

-- Strictly accessible by Ketua RT, Sekretaris RT, and Administrator Sistem
drop policy if exists official_letters_admin_select on public.official_letters;
create policy official_letters_admin_select on public.official_letters
  for select to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists official_letters_admin_insert on public.official_letters;
create policy official_letters_admin_insert on public.official_letters
  for insert to authenticated
  with check ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists official_letters_admin_update on public.official_letters;
create policy official_letters_admin_update on public.official_letters
  for update to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])))
  with check ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists official_letters_admin_delete on public.official_letters;
create policy official_letters_admin_delete on public.official_letters
  for delete to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));

-- ---------------------------------------------------------------------
-- 2. Monthly Performance Reports (Laporan Kinerja Pengurus RT)
-- ---------------------------------------------------------------------

create table if not exists public.performance_reports (
  id uuid primary key default gen_random_uuid(),
  activity_date date not null default current_date,
  period_month text not null,
  description text not null,
  location text not null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists perf_reports_period_idx
  on public.performance_reports (period_month desc, activity_date asc);
create index if not exists perf_reports_created_by_idx
  on public.performance_reports (created_by);

drop trigger if exists trg_perf_reports_updated_at on public.performance_reports;
create trigger trg_perf_reports_updated_at
  before update on public.performance_reports
  for each row execute function private.set_updated_at();

alter table public.performance_reports enable row level security;

-- Viewable by all pengurus; writable by Ketua RT, Sekretaris RT, Seksi Kegiatan, and Administrator Sistem
drop policy if exists perf_reports_pengurus_select on public.performance_reports;
create policy perf_reports_pengurus_select on public.performance_reports
  for select to authenticated
  using ((select private.is_pengurus()));

drop policy if exists perf_reports_admin_insert on public.performance_reports;
create policy perf_reports_admin_insert on public.performance_reports
  for insert to authenticated
  with check ((select private.has_role(array['ketua_rt', 'sekretaris', 'seksi_kegiatan'])));

drop policy if exists perf_reports_admin_update on public.performance_reports;
create policy perf_reports_admin_update on public.performance_reports
  for update to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris', 'seksi_kegiatan'])))
  with check ((select private.has_role(array['ketua_rt', 'sekretaris', 'seksi_kegiatan'])));

drop policy if exists perf_reports_admin_delete on public.performance_reports;
create policy perf_reports_admin_delete on public.performance_reports
  for delete to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));
