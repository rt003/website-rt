-- =====================================================================
-- Migration 06: Upgrade cash_ledger (account_type, receipt_path,
--               ipl_bill_id auto-sync), private storage bucket for
--               receipts, and clear initial sample rows
-- =====================================================================

alter table public.cash_ledger
  add column if not exists account_type text not null default 'rekening_bank'
    check (account_type in ('kas_tunai', 'rekening_bank')),
  add column if not exists receipt_path text,
  add column if not exists ipl_bill_id uuid unique references public.ipl_bills(id) on delete cascade,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists cash_ledger_account_idx on public.cash_ledger (account_type);
create index if not exists cash_ledger_category_idx on public.cash_ledger (category);

drop trigger if exists trg_cash_ledger_updated_at on public.cash_ledger;
create trigger trg_cash_ledger_updated_at
  before update on public.cash_ledger
  for each row execute function private.set_updated_at();

-- Clear the 10 initial sample entries so Bendahara starts clean
delete from public.cash_ledger;

-- Auto-sync trigger: when an ipl_bill is marked 'lunas', record into cash_ledger
-- under category 'Iuran Warga' without exposing resident name/house in public ledger.
create or replace function private.sync_ipl_bill_to_cash_ledger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account text;
  v_tx_date date;
  v_desc text;
begin
  if tg_op = 'DELETE' then
    delete from public.cash_ledger where ipl_bill_id = old.id;
    return old;
  end if;

  if new.status = 'lunas' then
    v_account := case
      when coalesce(new.payment_method, '') ilike '%tunai%' then 'kas_tunai'
      else 'rekening_bank'
    end;
    v_tx_date := coalesce((new.paid_at at time zone 'Asia/Jakarta')::date, current_date);
    v_desc := 'Pembayaran IPL Warga terverifikasi (Periode ' || new.period_month ||
      case
        when coalesce(new.payment_method, '') <> '' then ' • ' || new.payment_method
        else ''
      end || ')';

    insert into public.cash_ledger (
      transaction_date,
      type,
      category,
      account_type,
      description,
      amount,
      period_month,
      ipl_bill_id,
      created_by
    )
    values (
      v_tx_date,
      'pemasukan',
      'Iuran Warga',
      v_account,
      v_desc,
      new.amount,
      new.period_month,
      new.id,
      coalesce(new.verified_by, auth.uid())
    )
    on conflict (ipl_bill_id) do update
      set transaction_date = excluded.transaction_date,
          account_type = excluded.account_type,
          description = excluded.description,
          amount = excluded.amount,
          period_month = excluded.period_month,
          updated_at = now();
  elsif tg_op = 'UPDATE' and old.status = 'lunas' and new.status <> 'lunas' then
    delete from public.cash_ledger where ipl_bill_id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_ipl_bill_to_cash_ledger on public.ipl_bills;
create trigger trg_sync_ipl_bill_to_cash_ledger
  after insert or update of status, amount, payment_method, paid_at or delete
  on public.ipl_bills
  for each row execute function private.sync_ipl_bill_to_cash_ledger();

-- Private Storage Bucket for Cash Receipts / Nota
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cash-receipts',
  'cash-receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists cash_receipts_verified_select on storage.objects;
create policy cash_receipts_verified_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'cash-receipts'
    and (select private.is_verified_resident())
  );

drop policy if exists cash_receipts_finance_insert on storage.objects;
create policy cash_receipts_finance_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'cash-receipts'
    and (select private.has_role(array['ketua_rt', 'bendahara']))
  );

drop policy if exists cash_receipts_finance_update on storage.objects;
create policy cash_receipts_finance_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'cash-receipts'
    and (select private.has_role(array['ketua_rt', 'bendahara']))
  )
  with check (
    bucket_id = 'cash-receipts'
    and (select private.has_role(array['ketua_rt', 'bendahara']))
  );

drop policy if exists cash_receipts_finance_delete on storage.objects;
create policy cash_receipts_finance_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'cash-receipts'
    and (select private.has_role(array['ketua_rt', 'bendahara']))
  );
