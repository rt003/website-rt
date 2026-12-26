-- =====================================================================
-- Migration 07: Full Kartu Keluarga (KK) Schema, Landlord/Tenant Support,
--               NIK Login Profile Fields, and Population Mutations
-- =====================================================================

-- 1. Extend public.households for KK number & Landlord/Tenant separation
alter table public.households
  add column if not exists kk_number text,
  add column if not exists owner_name text,
  add column if not exists owner_phone text,
  add column if not exists owner_household_id uuid references public.households(id) on delete set null,
  add column if not exists ipl_payer text not null default 'penghuni'
    check (ipl_payer in ('penghuni', 'pemilik'));

create index if not exists households_owner_household_idx on public.households (owner_household_id);

-- 2. Extend public.family_members with full Dukcapil Kartu Keluarga (KK) fields
alter table public.family_members
  add column if not exists nik text,
  add column if not exists birth_place text,
  add column if not exists birth_date date,
  add column if not exists religion text default 'Islam',
  add column if not exists education text,
  add column if not exists occupation text,
  add column if not exists blood_type text default 'Tidak Tahu',
  add column if not exists marital_status text default 'Belum Kawin',
  add column if not exists citizenship text not null default 'WNI',
  add column if not exists is_resident_ktp boolean not null default true,
  add column if not exists mutation_date date,
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists family_members_nik_active_unique_idx
  on public.family_members (nik)
  where nik is not null and status = 'aktif';

drop trigger if exists trg_family_members_updated_at on public.family_members;
create trigger trg_family_members_updated_at
  before update on public.family_members
  for each row execute function private.set_updated_at();

create or replace function private.sync_family_member_derived_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.nik is not null then
    new.nik := nullif(regexp_replace(trim(new.nik), '\D', '', 'g'), '');
  end if;
  if new.nik is not null then
    new.nik_last4 := right(new.nik, 4);
  end if;
  if new.birth_date is not null then
    new.birth_year := extract(year from new.birth_date)::integer;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_family_member_derived on public.family_members;
create trigger trg_sync_family_member_derived
  before insert or update on public.family_members
  for each row execute function private.sync_family_member_derived_fields();

-- 3. Extend public.profiles for NIK login & multi-account per household
alter table public.profiles
  add column if not exists nik text unique,
  add column if not exists family_member_id uuid references public.family_members(id) on delete set null;

create index if not exists profiles_family_member_idx on public.profiles (family_member_id);

-- Helper: returns true if a household belongs to current user OR is a rental owned by user's household
create or replace function private.can_access_household_billing(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.households h
    where h.id = target_household_id
      and (
        h.id = (select private.current_household_id())
        or h.owner_household_id = (select private.current_household_id())
        or h.owner_user_id = (select auth.uid())
      )
  );
$$;

revoke execute on function private.can_access_household_billing(uuid) from public, anon;
grant execute on function private.can_access_household_billing(uuid) to authenticated;

-- Update households & ipl_bills SELECT/UPDATE so RT 003 landlords can also view/pay IPL for their rental unit
drop policy if exists households_select on public.households;
create policy households_select on public.households
  for select to authenticated
  using (
    owner_user_id = (select auth.uid())
    or id = (select private.current_household_id())
    or owner_household_id = (select private.current_household_id())
    or (select private.has_role(array['ketua_rt', 'sekretaris', 'bendahara']))
  );

drop policy if exists ipl_bills_select on public.ipl_bills;
create policy ipl_bills_select on public.ipl_bills
  for select to authenticated
  using (
    (select private.can_access_household_billing(household_id))
    or (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
  );

drop policy if exists ipl_bills_update on public.ipl_bills;
create policy ipl_bills_update on public.ipl_bills
  for update to authenticated
  using (
    (select private.can_access_household_billing(household_id))
    or (select private.has_role(array['ketua_rt', 'bendahara']))
  )
  with check (
    (select private.can_access_household_billing(household_id))
    or (select private.has_role(array['ketua_rt', 'bendahara']))
  );

-- 4. Population Mutations Table (Lahir, Mati, Pindah, Datang — Rekap Kelurahan)
create table if not exists public.population_mutations (
  id uuid primary key default gen_random_uuid(),
  mutation_date date not null default current_date,
  period_month text not null,
  mutation_type text not null check (mutation_type in ('lahir', 'mati', 'pindah', 'datang')),
  full_name text not null,
  gender text not null check (gender in ('L', 'P')),
  household_id uuid references public.households(id) on delete set null,
  house_code text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists pop_mutations_period_idx on public.population_mutations (period_month desc, mutation_date desc);
create index if not exists pop_mutations_household_idx on public.population_mutations (household_id);
create index if not exists pop_mutations_created_by_idx on public.population_mutations (created_by);

alter table public.population_mutations enable row level security;

drop policy if exists pop_mutations_admin_select on public.population_mutations;
create policy pop_mutations_admin_select on public.population_mutations
  for select to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists pop_mutations_admin_insert on public.population_mutations;
create policy pop_mutations_admin_insert on public.population_mutations
  for insert to authenticated
  with check ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists pop_mutations_admin_update on public.population_mutations;
create policy pop_mutations_admin_update on public.population_mutations
  for update to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])))
  with check ((select private.has_role(array['ketua_rt', 'sekretaris'])));

drop policy if exists pop_mutations_admin_delete on public.population_mutations;
create policy pop_mutations_admin_delete on public.population_mutations
  for delete to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));
