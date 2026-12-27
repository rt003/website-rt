-- =====================================================================
-- Migration 15: Private Payment Channels (Bank Account + Official QRIS)
--               & Private Resident IPL Transfer Proof Receipts
-- =====================================================================

-- 1. Private single-row payment configuration table (verified RT 003 residents ONLY)
create table if not exists public.rt_payment_channels (
  id integer primary key default 1 check (id = 1),
  bank_name text not null default '',
  account_number text not null default '',
  account_holder text not null default '',
  qris_image_path text,
  qris_merchant_name text not null default 'Kas RT 003 / RW 06 Taman Cipondoh Permai',
  payment_instructions text not null default 'Jatuh tempo pembayaran IPL adalah tanggal 25 setiap bulan. Warga diperkenankan membayar rapel di muka dan melampirkan bukti transaksi di Portal Warga untuk verifikasi Bendahara RT.',
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.rt_payment_channels (id)
values (1)
on conflict (id) do nothing;

create index if not exists rt_payment_channels_updated_by_idx
  on public.rt_payment_channels (updated_by)
  where updated_by is not null;

drop trigger if exists trg_rt_payment_channels_updated_at on public.rt_payment_channels;
create trigger trg_rt_payment_channels_updated_at
  before update on public.rt_payment_channels
  for each row execute function private.set_updated_at();

alter table public.rt_payment_channels enable row level security;

-- Strictly verified RT 003 residents & pengurus can view bank/QRIS info (anon = 0 rows)
drop policy if exists rt_payment_channels_verified_select on public.rt_payment_channels;
create policy rt_payment_channels_verified_select on public.rt_payment_channels
  for select to authenticated
  using ((select private.is_verified_resident()));

-- Bendahara, Ketua RT, Sekretaris & Super Admin can manage payment channels
drop policy if exists rt_payment_channels_admin_insert on public.rt_payment_channels;
create policy rt_payment_channels_admin_insert on public.rt_payment_channels
  for insert to authenticated
  with check ((select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris'])));

drop policy if exists rt_payment_channels_admin_update on public.rt_payment_channels;
create policy rt_payment_channels_admin_update on public.rt_payment_channels
  for update to authenticated
  using ((select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris'])))
  with check ((select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris'])));

-- 2. Add proof_path column on ipl_bills for citizen transfer/QRIS receipts
alter table public.ipl_bills
  add column if not exists proof_path text;

-- 3. Private Storage Bucket: rt-payment-assets (Official QRIS Image)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'rt-payment-assets',
  'rt-payment-assets',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists rt_payment_assets_select on storage.objects;
create policy rt_payment_assets_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'rt-payment-assets'
    and (select private.is_verified_resident())
  );

drop policy if exists rt_payment_assets_insert on storage.objects;
create policy rt_payment_assets_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'rt-payment-assets'
    and (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
  );

drop policy if exists rt_payment_assets_update on storage.objects;
create policy rt_payment_assets_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'rt-payment-assets'
    and (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
  )
  with check (
    bucket_id = 'rt-payment-assets'
    and (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
  );

drop policy if exists rt_payment_assets_delete on storage.objects;
create policy rt_payment_assets_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'rt-payment-assets'
    and (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
  );

-- 4. Private Storage Bucket: ipl-proofs (Citizen Transfer / QRIS Receipts)
--    Path format: <household_id>/<bill_id>-<timestamp>-<filename>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ipl-proofs',
  'ipl-proofs',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists ipl_proofs_select on storage.objects;
create policy ipl_proofs_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'ipl-proofs'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or exists (
        select 1
        from public.households h
        where h.id::text = (storage.foldername(name))[1]
          and h.owner_household_id = (select private.current_household_id())
      )
      or (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
    )
  );

drop policy if exists ipl_proofs_insert on storage.objects;
create policy ipl_proofs_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'ipl-proofs'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or exists (
        select 1
        from public.households h
        where h.id::text = (storage.foldername(name))[1]
          and h.owner_household_id = (select private.current_household_id())
      )
      or (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
    )
  );

drop policy if exists ipl_proofs_update on storage.objects;
create policy ipl_proofs_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'ipl-proofs'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or exists (
        select 1
        from public.households h
        where h.id::text = (storage.foldername(name))[1]
          and h.owner_household_id = (select private.current_household_id())
      )
      or (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
    )
  )
  with check (
    bucket_id = 'ipl-proofs'
    and (
      (storage.foldername(name))[1] = (select private.current_household_id())::text
      or exists (
        select 1
        from public.households h
        where h.id::text = (storage.foldername(name))[1]
          and h.owner_household_id = (select private.current_household_id())
      )
      or (select private.has_role(array['ketua_rt', 'bendahara', 'sekretaris']))
    )
  );

drop policy if exists ipl_proofs_delete on storage.objects;
create policy ipl_proofs_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'ipl-proofs'
    and (select private.has_role(array['ketua_rt', 'bendahara']))
  );
