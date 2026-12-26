import { useMemo, useRef, useState } from 'react';
import {
  Wallet,
  Banknote,
  Landmark,
  Plus,
  Edit3,
  Trash2,
  Download,
  Printer,
  Paperclip,
  ExternalLink,
  Lock,
  Sparkles,
  X,
  BarChart3,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDate, formatPeriodMonth, formatRupiah } from '../utils/format';
import {
  ACCOUNT_META,
  computeCategoryBreakdown,
  computeLedgerWithRunningBalance,
  exportCashLedgerToCsv,
  getAccountMeta,
  getCategoriesForType,
  openCashReceipt,
  printCashReport,
  uploadCashReceipt,
} from '../utils/cash';

export default function CashLedgerManager({
  user,
  perms,
  roleMeta,
  rtProfile,
  officials,
  cashLedger,
  onRefreshPublic,
  onNotify,
}) {
  const fileInputRef = useRef(null);

  const [editingRow, setEditingRow] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receiptFile, setReceiptFile] = useState(null);

  const [form, setForm] = useState({
    transaction_date: new Date().toISOString().slice(0, 10),
    type: 'pemasukan',
    account_type: 'rekening_bank',
    category: 'Iuran Warga',
    amount: '',
    description: '',
  });

  // Filters
  const [periodFilter, setPeriodFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showRecap, setShowRecap] = useState(true);

  const { rowsDesc, summary } = useMemo(
    () => computeLedgerWithRunningBalance(cashLedger),
    [cashLedger]
  );

  const periods = useMemo(() => {
    return Array.from(new Set(rowsDesc.map((r) => r.period_month))).sort((a, b) =>
      a < b ? 1 : -1
    );
  }, [rowsDesc]);

  const filteredRows = useMemo(() => {
    return rowsDesc.filter((row) => {
      if (periodFilter !== 'all' && row.period_month !== periodFilter) return false;
      if (accountFilter !== 'all' && row.account_type !== accountFilter) return false;
      if (typeFilter !== 'all' && row.type !== typeFilter) return false;
      return true;
    });
  }, [rowsDesc, periodFilter, accountFilter, typeFilter]);

  const breakdown = useMemo(() => computeCategoryBreakdown(filteredRows), [filteredRows]);

  const resetForm = (nextType = 'pemasukan') => {
    setEditingRow(null);
    setReceiptFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setForm({
      transaction_date: new Date().toISOString().slice(0, 10),
      type: nextType,
      account_type: 'rekening_bank',
      category: getCategoriesForType(nextType)[0],
      amount: '',
      description: '',
    });
  };

  const handleTypeChange = (nextType) => {
    const validCategories = getCategoriesForType(nextType);
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: validCategories.includes(prev.category) ? prev.category : validCategories[0],
    }));
  };

  const handlePresetOpeningBalance = (accType) => {
    setEditingRow(null);
    setForm({
      transaction_date: new Date().toISOString().slice(0, 10),
      type: 'pemasukan',
      account_type: accType,
      category: 'Pemasukan Lainnya',
      amount: '',
      description:
        accType === 'kas_tunai'
          ? 'Saldo Awal Kas Tunai RT 003'
          : 'Saldo Awal Rekening Bank / QRIS RT 003',
    });
  };

  const handleStartEdit = (row) => {
    if (row.ipl_bill_id) {
      onNotify?.(
        'Transaksi ini otomatis berasal dari verifikasi Tagihan IPL. Ubah statusnya di tab Tagihan & Verifikasi IPL.',
        'error'
      );
      return;
    }
    setEditingRow(row);
    setReceiptFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setForm({
      transaction_date: row.transaction_date,
      type: row.type,
      account_type: row.account_type || 'rekening_bank',
      category: row.category,
      amount: String(row.amount),
      description: row.description,
    });
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const amt = Number(form.amount);
      if (!amt || amt <= 0) throw new Error('Nominal transaksi harus lebih dari Rp 0.');
      if (!form.description.trim()) throw new Error('Uraian transaksi wajib diisi.');

      let nextReceiptPath = editingRow?.receipt_path || null;
      if (receiptFile) {
        nextReceiptPath = await uploadCashReceipt(receiptFile, form.transaction_date);
      }

      const payload = {
        transaction_date: form.transaction_date,
        type: form.type,
        account_type: form.account_type,
        category: form.category,
        description: form.description.trim(),
        amount: amt,
        period_month: form.transaction_date.slice(0, 7),
        receipt_path: nextReceiptPath,
      };

      if (editingRow) {
        const { error } = await supabase
          .from('cash_ledger')
          .update(payload)
          .eq('id', editingRow.id);
        if (error) throw error;
        onNotify?.('Transaksi kas RT berhasil diperbarui.', 'success');
      } else {
        const { error } = await supabase
          .from('cash_ledger')
          .insert({ ...payload, created_by: user.id });
        if (error) throw error;
        onNotify?.('Transaksi kas RT berhasil dicatat.', 'success');
      }

      resetForm(form.type);
      await onRefreshPublic?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan transaksi kas.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (row) => {
    if (row.ipl_bill_id) {
      onNotify?.(
        'Transaksi ini tersinkron otomatis dari Tagihan IPL. Untuk membatalkan, ubah status tagihannya di tab Tagihan IPL.',
        'error'
      );
      return;
    }
    try {
      const { error } = await supabase.from('cash_ledger').delete().eq('id', row.id);
      if (error) throw error;
      if (row.receipt_path) {
        await supabase.storage.from('cash-receipts').remove([row.receipt_path]);
      }
      if (editingRow?.id === row.id) resetForm();
      await onRefreshPublic?.();
      onNotify?.('Transaksi kas dihapus.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Gagal menghapus transaksi.', 'error');
    }
  };

  const handleViewReceipt = async (path) => {
    try {
      await openCashReceipt(path);
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuka bukti nota.', 'error');
    }
  };

  const handleExportCsv = () => {
    exportCashLedgerToCsv({
      rows: filteredRows,
      overallSummary: summary,
      periodFilter,
      accountFilter,
    });
    onNotify?.('File Excel (CSV) Laporan Kas berhasil diunduh.', 'success');
  };

  const handlePrintPdf = () => {
    try {
      printCashReport({
        rows: filteredRows,
        overallSummary: summary,
        periodFilter,
        accountFilter,
        rtProfile,
        officials,
      });
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyiapkan tampilan cetak PDF.', 'error');
    }
  };

  const categories = getCategoriesForType(form.type);
  const useAccountBalance = accountFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* 3 Balance Cards: Cash, Bank/QRIS, Total */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-amber-800">
              Saldo Kas Tunai
            </span>
            <Banknote className="h-5 w-5 text-amber-700" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-950">
            {formatRupiah(summary.tunaiBalance)}
          </p>
          <p className="mt-1 text-[11px] text-amber-800">
            Masuk {formatRupiah(summary.tunaiIncome)} • Keluar{' '}
            {formatRupiah(summary.tunaiExpense)}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-sky-800">
              Saldo Rekening Bank / QRIS
            </span>
            <Landmark className="h-5 w-5 text-sky-700" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-sky-950">
            {formatRupiah(summary.bankBalance)}
          </p>
          <p className="mt-1 text-[11px] text-sky-800">
            Masuk {formatRupiah(summary.bankIncome)} • Keluar{' '}
            {formatRupiah(summary.bankExpense)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-700 to-teal-700 p-5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-emerald-100">
              Total Saldo Kas RT 003
            </span>
            <Wallet className="h-5 w-5 text-emerald-200" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">{formatRupiah(summary.balance)}</p>
          <p className="mt-1 text-[11px] text-emerald-100">
            Masuk {formatRupiah(summary.income)} • Keluar {formatRupiah(summary.expense)}
          </p>
        </div>
      </div>

      {/* Form + Ledger Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        {perms.canManageCashLedger ? (
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">
                {editingRow ? 'Edit Transaksi Kas RT' : 'Catat Transaksi Kas RT'}
              </h2>
              {editingRow && (
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                  Batal Edit
                </button>
              )}
            </div>

            {!editingRow && cashLedger.length === 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <p className="font-bold">Mulai Pencatatan Saldo Awal Bendahara:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePresetOpeningBalance('kas_tunai')}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-50"
                  >
                    + Saldo Awal Tunai
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePresetOpeningBalance('rekening_bank')}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200 hover:bg-sky-50"
                  >
                    + Saldo Awal Bank/QRIS
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal *
                </label>
                <input
                  type="date"
                  required
                  value={form.transaction_date}
                  onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jenis Transaksi *
                </label>
                <select
                  value={form.type}
                  onChange={(e) => handleTypeChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                >
                  <option value="pemasukan">Pemasukan (+)</option>
                  <option value="pengeluaran">Pengeluaran (-)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Sumber Dana / Akun Kas *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(ACCOUNT_META).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setForm({ ...form, account_type: key })}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      form.account_type === key
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {meta.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kategori ({form.type === 'pemasukan' ? '4 Pos Pemasukan' : '12 Pos Pengeluaran'}) *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nominal (Rupiah) *
              </label>
              <input
                type="number"
                required
                min={100}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="Contoh: 1800000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Uraian Transaksi *
              </label>
              <textarea
                rows={2}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Contoh: Setoran iuran rutin RW 06 bulan Desember 2026"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Bukti Nota / Kwitansi (Opsional — JPG/PNG/PDF, maks 5 MB)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-1 file:text-xs file:font-bold file:text-emerald-800"
              />
              {editingRow?.receipt_path && !receiptFile && (
                <p className="mt-1 text-[11px] text-emerald-700">
                  Nota tersimpan. Unggah file baru jika ingin mengganti.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {submitting
                ? 'Menyimpan...'
                : editingRow
                ? 'Simpan Perubahan Transaksi'
                : 'Simpan Transaksi Kas'}
            </button>

            <p className="text-[11px] leading-relaxed text-slate-500">
              <Sparkles className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />
              Pembayaran IPL yang diverifikasi <strong>Lunas</strong> di tab{' '}
              <strong>Tagihan IPL</strong> akan masuk otomatis ke Buku Kas sebagai{' '}
              <strong>Iuran Warga</strong>.
            </p>
          </form>
        ) : (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 lg:col-span-4">
            <div className="flex items-center gap-2 text-amber-900">
              <Lock className="h-5 w-5" />
              <h2 className="text-base font-extrabold">Mode Pantau Saja</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-amber-900">
              Sesuai pembagian kewenangan AD Pasal 11, pencatatan, pengeditan, dan penghapusan
              Buku Kas RT merupakan kewenangan <strong>Bendahara RT</strong> dan{' '}
              <strong>Ketua RT</strong>. Peran Anda (<strong>{roleMeta.label}</strong>) dapat
              memantau, mengunduh Excel CSV, dan mencetak laporan kas.
            </p>
          </div>
        )}

        {/* Right Side: Rekap Kategori & Actions */}
        <div
          className={`space-y-4 ${
            perms.canManageCashLedger ? 'lg:col-span-7' : 'lg:col-span-8'
          }`}
        >
          {/* Filter + Export Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <select
                  value={periodFilter}
                  onChange={(e) => setPeriodFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">Semua Periode</option>
                  {periods.map((p) => (
                    <option key={p} value={p}>
                      {formatPeriodMonth(p)}
                    </option>
                  ))}
                </select>

                <select
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">Semua Akun Kas</option>
                  <option value="kas_tunai">Kas Tunai</option>
                  <option value="rekening_bank">Rekening Bank / QRIS</option>
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                >
                  <option value="all">Semua Jenis</option>
                  <option value="pemasukan">Pemasukan</option>
                  <option value="pengeluaran">Pengeluaran</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowRecap((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <BarChart3 className="h-3.5 w-3.5 text-emerald-700" />
                  {showRecap ? 'Sembunyikan Rekap' : 'Rekap Kategori'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Excel (CSV)
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak / PDF
                </button>
              </div>
            </div>

            {/* Category Recap */}
            {showRecap && (
              <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                    Rekap Pemasukan ({formatRupiah(breakdown.periodIncome)})
                  </h3>
                  <div className="mt-2 space-y-1.5">
                    {breakdown.incomeBreakdown.map((item) => (
                      <div
                        key={item.category}
                        className="flex items-center justify-between rounded-lg bg-emerald-50/50 px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate pr-2 text-slate-700">
                          {item.category}{' '}
                          {item.count > 0 && (
                            <span className="text-[10px] text-slate-400">({item.count}x)</span>
                          )}
                        </span>
                        <span className="whitespace-nowrap font-bold text-emerald-800">
                          {formatRupiah(item.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-rose-800">
                    Rekap Pengeluaran ({formatRupiah(breakdown.periodExpense)})
                  </h3>
                  <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {breakdown.expenseBreakdown.map((item) => (
                      <div
                        key={item.category}
                        className="flex items-center justify-between rounded-lg bg-rose-50/40 px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate pr-2 text-slate-700">
                          {item.category}{' '}
                          {item.count > 0 && (
                            <span className="text-[10px] text-slate-400">({item.count}x)</span>
                          )}
                        </span>
                        <span className="whitespace-nowrap font-bold text-rose-800">
                          {formatRupiah(item.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Ledger Table with Running Balance (Cards on Mobile, Table on Tablet/Desktop) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="text-base font-extrabold text-slate-900">
              Riwayat Buku Kas & Saldo Berjalan ({filteredRows.length} transaksi)
            </h3>

            {/* Mobile Cards (< md) */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredRows.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Buku kas masih kosong. Mulai dengan mencatat Saldo Awal atau transaksi pertama.
                </p>
              ) : (
                filteredRows.map((row) => {
                  const accMeta = getAccountMeta(row.account_type);
                  return (
                    <div
                      key={row.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-700">
                            {formatDate(row.transaction_date)}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${accMeta.badge}`}
                          >
                            {accMeta.shortLabel}
                          </span>
                          {row.ipl_bill_id && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                              <Sparkles className="h-2.5 w-2.5" />
                              IPL
                            </span>
                          )}
                        </div>
                        <span
                          className={`shrink-0 text-sm font-extrabold ${
                            row.type === 'pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {row.type === 'pemasukan' ? '+ ' : '- '}
                          {formatRupiah(row.amount)}
                        </span>
                      </div>

                      <div className="mt-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.type === 'pemasukan'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {row.category}
                        </span>
                        <p className="mt-1 text-slate-700">{row.description}</p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                        <div>
                          <span className="text-[10px] text-slate-400">
                            {useAccountBalance ? 'Saldo Akun' : 'Saldo Berjalan'}:{' '}
                          </span>
                          <span className="font-extrabold text-slate-900">
                            {formatRupiah(
                              useAccountBalance
                                ? row.accountRunningBalance
                                : row.runningBalance
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {row.receipt_path && (
                            <button
                              type="button"
                              onClick={() => handleViewReceipt(row.receipt_path)}
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-sky-700"
                            >
                              <Paperclip className="h-3 w-3" />
                              Nota
                            </button>
                          )}
                          {perms.canManageCashLedger && !row.ipl_bill_id && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(row)}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600"
                                title="Edit"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(row)}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-500"
                                title="Hapus"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop & Tablet Table (>= md) */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <th className="px-3 py-2.5">Tanggal & Akun</th>
                    <th className="px-3 py-2.5">Kategori & Uraian</th>
                    <th className="px-3 py-2.5 text-right">Nominal</th>
                    <th className="px-3 py-2.5 text-right">
                      {useAccountBalance ? 'Saldo Akun' : 'Saldo Berjalan'}
                    </th>
                    <th className="px-3 py-2.5 text-right">Nota / Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Buku kas masih kosong. Mulai dengan mencatat Saldo Awal atau transaksi
                        pertama di formulir sebelah kiri.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const accMeta = getAccountMeta(row.account_type);
                      return (
                        <tr key={row.id} className="hover:bg-emerald-50/30">
                          <td className="whitespace-nowrap px-3 py-3">
                            <p className="font-semibold text-slate-800">
                              {formatDate(row.transaction_date)}
                            </p>
                            <span
                              className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${accMeta.badge}`}
                            >
                              {accMeta.shortLabel}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  row.type === 'pemasukan'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {row.category}
                              </span>
                              {row.ipl_bill_id && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                                  <Sparkles className="h-2.5 w-2.5" />
                                  Otomatis IPL
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-slate-700">{row.description}</p>
                          </td>
                          <td
                            className={`whitespace-nowrap px-3 py-3 text-right font-extrabold ${
                              row.type === 'pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {row.type === 'pemasukan' ? '+ ' : '- '}
                            {formatRupiah(row.amount)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right font-extrabold text-slate-900">
                            {formatRupiah(
                              useAccountBalance
                                ? row.accountRunningBalance
                                : row.runningBalance
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {row.receipt_path && (
                                <button
                                  type="button"
                                  onClick={() => handleViewReceipt(row.receipt_path)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-100"
                                  title="Lihat Bukti Nota"
                                >
                                  <Paperclip className="h-3 w-3" />
                                  <ExternalLink className="h-3 w-3" />
                                </button>
                              )}
                              {perms.canManageCashLedger && !row.ipl_bill_id && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(row)}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                                    title="Edit Transaksi"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(row)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                    title="Hapus Transaksi"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
