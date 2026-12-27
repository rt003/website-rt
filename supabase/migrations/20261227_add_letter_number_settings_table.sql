-- =====================================================================
-- Migration 14: Private Per-Year Letter Number Starting Offsets
--               (Supports mid-year migration from manual ledger to web)
-- =====================================================================

create table if not exists public.letter_number_settings (
  letter_year integer primary key check (letter_year >= 2020 and letter_year <= 2100),
  last_numbers jsonb not null default '{"SP":0,"KET":0,"SE":0,"UND":0,"KEP":0}'::jsonb,
  notes text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists letter_number_settings_updated_by_idx
  on public.letter_number_settings (updated_by)
  where updated_by is not null;

drop trigger if exists trg_letter_number_settings_updated_at on public.letter_number_settings;
create trigger trg_letter_number_settings_updated_at
  before update on public.letter_number_settings
  for each row execute function private.set_updated_at();

alter table public.letter_number_settings enable row level security;

drop policy if exists letter_number_settings_select on public.letter_number_settings;
create policy letter_number_settings_select on public.letter_number_settings
  for select to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists letter_number_settings_insert on public.letter_number_settings;
create policy letter_number_settings_insert on public.letter_number_settings
  for insert to authenticated
  with check ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists letter_number_settings_update on public.letter_number_settings;
create policy letter_number_settings_update on public.letter_number_settings
  for update to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])))
  with check ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists letter_number_settings_delete on public.letter_number_settings;
create policy letter_number_settings_delete on public.letter_number_settings
  for delete to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));
