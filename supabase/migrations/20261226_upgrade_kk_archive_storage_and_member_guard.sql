-- =====================================================================
-- Migration 08: Private KK Document Archive Storage, Mutation -> Member
--               Auto-Sync Trigger, and Guard Member Deletion
-- =====================================================================

-- 1. Add kk_document_path to households
alter table public.households
  add column if not exists kk_document_path text;

-- 2. Link population_mutations to family_members & auto-update member status
alter table public.population_mutations
  add column if not exists family_member_id uuid references public.family_members(id) on delete set null;

create index if not exists pop_mutations_member_idx on public.population_mutations (family_member_id);

create or replace function private.sync_mutation_to_family_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.family_member_id is not null and new.mutation_type in ('mati', 'pindah') then
    update public.family_members
    set status = case when new.mutation_type = 'mati' then 'meninggal' else 'pindah' end,
        mutation_date = new.mutation_date,
        updated_at = now()
    where id = new.family_member_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_mutation_to_family_member on public.population_mutations;
create trigger trg_sync_mutation_to_family_member
  after insert on public.population_mutations
  for each row execute function private.sync_mutation_to_family_member();

-- 3. Restrict family_members DELETE strictly to ketua_rt, sekretaris, super_admin
--    (prevents warga from accidentally deleting official KK records)
drop policy if exists family_members_delete on public.family_members;
create policy family_members_delete on public.family_members
  for delete to authenticated
  using ((select private.has_role(array['ketua_rt', 'sekretaris'])));

-- 4. Private Storage Bucket for Household KK Scans/Photos (kk-documents)
--    Path format: <household_id>/<filename>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'kk-documents',
  'kk-documents',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists kk_docs_select on storage.objects;
create policy kk_docs_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'kk-documents'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists kk_docs_insert on storage.objects;
create policy kk_docs_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'kk-documents'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists kk_docs_update on storage.objects;
create policy kk_docs_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'kk-documents'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  )
  with check (
    bucket_id = 'kk-documents'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or (select private.has_role(array['ketua_rt', 'sekretaris']))
    )
  );

drop policy if exists kk_docs_delete on storage.objects;
create policy kk_docs_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'kk-documents'
    and (select private.has_role(array['ketua_rt', 'sekretaris']))
  );
