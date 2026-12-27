import { useMemo, useState } from 'react';
import {
  Wallet,
  Banknote,
  Landmark,
  Lock,
  Info,
  CreditCard,
  ArrowRight,
  Clock,
  ShieldCheck,
  Download,
  Printer,
  Paperclip,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import {
  IPL_TARIFFS,
  formatDate,
  formatPeriodMonth,
  formatRupiah,
} from '../utils/format';
import {
  computeCategoryBreakdown,
  computeLedgerWithRunningBalance,
  exportCashLedgerToCsv,
  getAccountMeta,
  openCashReceipt,
  printCashReport,
} from '../utils/cash';

export default function FinancePage({
  rtProfile,
  officials,
  cashLedger,
  user,
  canViewCash,
  onNavigate,
  onOpenAuth,
  onNotify,
}) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');

  const { rowsDesc, summary } = useMemo(
    () => computeLedgerWithRunningBalance(cashLedger),
    [cashLedger]
  );

  const periods = useMemo(() => {
    return Array.from(new Set(rowsDesc.map((r) => r.period_month))).sort((a, b) =>
      a < b ? 1 : -1
    );
  }, [rowsDesc]);

  const filtered = useMemo(() => {
    return rowsDesc.filter((row) => {
      if (typeFilter !== 'all' && row.type !== typeFilter) return false;
      if (periodFilter !== 'all' && row.period_month !== periodFilter) return false;
      if (accountFilter !== 'all' && row.account_type !== accountFilter) return false;
      return true;
    });
  }, [rowsDesc, typeFilter, periodFilter, accountFilter]);

  const breakdown = useMemo(() => computeCategoryBreakdown(filtered), [filtered]);
  const useAccountBalance = accountFilter !== 'all';

  const handleOpenReceipt = async (path) => {
    try {
      await openCashReceipt(path);
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuka lampiran bukti nota.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Compact Aurora Hero Header */}
      <section className="aurora-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-teal-800 to-emerald-900 p-6 text-white shadow-xl sm:p-8">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-50 backdrop-blur-sm">
            <Wallet className="h-3.5 w-3.5 text-emerald-200" />
            <span>Keuangan Internal &amp; Ketentuan IPL RT 003 / RW 06</span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Laporan Kas RT &amp; Ketentuan Iuran IPL
          </h1>
          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-emerald-100/95 sm:text-sm">
            Demi menjaga keamanan informasi internal lingkungan, saldo (Kas Tunai &amp; Rekening
            Bank/QRIS) serta buku kas RT 003 hanya dapat diakses oleh{' '}
            <strong className="text-white">
              warga RT 003 yang telah login dan diverifikasi Pengurus
            </strong>
            . Ketentuan umum tarif IPL (ART Pasal 4) tetap disajikan secara terbuka di bagian bawah
            halaman ini.
          </p>
        </div>
      </section>

      {/* Private Gate or Verified KPI Summary Card */}
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-7">
        {/* Private Gate or Verified KPI Cards */}
        {!user ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Saldo & Buku Kas RT Dilindungi (Khusus Warga RT 003)
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Silakan masuk dengan akun warga RT 003 Anda untuk melihat laporan saldo
                    Kas Tunai & Rekening Bank, rekap kategori, bukti nota, serta status tagihan
                    IPL pribadi Anda.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  Masuk Akun Warga
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                >
                  Daftar Baru
                </button>
              </div>
            </div>
          </div>
        ) : !canViewCash ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-amber-950">
                  Akun Anda Menunggu Verifikasi Pengurus RT 003
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">
                  Untuk mencegah warga di luar RT 003 melihat laporan keuangan lingkungan, akses
                  Saldo & Buku Kas RT baru akan terbuka secara otomatis setelah Pengurus RT 003
                  memverifikasi data rumah Anda. Silakan lengkapi data rumah di{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('portal-warga')}
                    className="font-extrabold underline hover:text-amber-700"
                  >
                    Portal Warga
                  </button>{' '}
                  atau hubungi Sekretaris RT ({rtProfile?.phone_sekretaris || '0822-19000-662'}).
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Akses Terverifikasi — Warga / Pengurus RT 003</span>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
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

              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5">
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

              <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-emerald-700 to-teal-700 p-5 text-white shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-emerald-100">
                    Total Saldo Kas RT
                  </span>
                  <Wallet className="h-5 w-5 text-emerald-200" />
                </div>
                <p className="mt-2 text-2xl font-extrabold">{formatRupiah(summary.balance)}</p>
                <p className="mt-1 text-[11px] text-emerald-100">
                  Masuk {formatRupiah(summary.income)} • Keluar {formatRupiah(summary.expense)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Verified-Only: Category Recap + Cash Ledger Table */}
      {canViewCash && (
        <>
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50/80 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Cek Tagihan / Tunggakan IPL Rumah Anda
                </h2>
                <p className="text-sm text-slate-600">
                  Rincian tagihan & bukti transfer IPL bersifat rahasia per rumah. Buka Portal
                  Warga untuk melihat riwayat IPL rumah Anda dan mengirim konfirmasi bayar.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('portal-warga')}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
            >
              <span>Cek IPL Saya</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Rekap per Kategori */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Rekapitulasi per Pos Pemasukan & Pengeluaran
                </h2>
                <p className="text-xs text-slate-500">
                  Mengikuti 4 pos pemasukan & 12 pos pengeluaran rutin RT 003 / RW 06
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    exportCashLedgerToCsv({
                      rows: filtered,
                      overallSummary: summary,
                      periodFilter,
                      accountFilter,
                    });
                    onNotify?.('File Excel (CSV) Laporan Kas berhasil diunduh.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Excel (CSV)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      printCashReport({
                        rows: filtered,
                        overallSummary: summary,
                        periodFilter,
                        accountFilter,
                        rtProfile,
                        officials,
                      });
                    } catch (err) {
                      onNotify?.(err.message, 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak / PDF
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                  Pemasukan Rutin ({formatRupiah(breakdown.periodIncome)})
                </h3>
                <div className="mt-2.5 space-y-1.5">
                  {breakdown.incomeBreakdown.map((item) => (
                    <div
                      key={item.category}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs shadow-2xs"
                    >
                      <span className="text-slate-700">{item.category}</span>
                      <span className="font-bold text-emerald-800">
                        {formatRupiah(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-rose-100 bg-rose-50/30 p-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-rose-800">
                  Pengeluaran Rutin ({formatRupiah(breakdown.periodExpense)})
                </h3>
                <div className="mt-2.5 max-h-60 space-y-1.5 overflow-y-auto pr-1">
                  {breakdown.expenseBreakdown.map((item) => (
                    <div
                      key={item.category}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs shadow-2xs"
                    >
                      <span className="truncate pr-2 text-slate-700">{item.category}</span>
                      <span className="whitespace-nowrap font-bold text-rose-800">
                        {formatRupiah(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Buku Kas Table */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Buku Kas Internal RT 003 & Saldo Berjalan
                </h2>
                <p className="text-xs text-slate-500">
                  Hanya tampil bagi warga RT 003 terverifikasi & Pengurus RT
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={periodFilter}
                  onChange={(e) => setPeriodFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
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
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Semua Akun Kas</option>
                  <option value="kas_tunai">Kas Tunai</option>
                  <option value="rekening_bank">Rekening Bank / QRIS</option>
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Semua Jenis</option>
                  <option value="pemasukan">Pemasukan</option>
                  <option value="pengeluaran">Pengeluaran</option>
                </select>
              </div>
            </div>

            {/* Mobile Transaction Cards (< md) */}
            <div className="mt-4 space-y-3 md:hidden">
              {filtered.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Belum ada transaksi kas yang tercatat pada filter ini.
                </p>
              ) : (
                filtered.map((row) => {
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
                        {row.ipl_bill_id && (
                          <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                            <Sparkles className="h-2.5 w-2.5" />
                            IPL
                          </span>
                        )}
                        <p className="mt-1 text-slate-700">{row.description}</p>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/70 pt-2">
                        <span className="text-[11px] font-extrabold text-slate-900">
                          Saldo:{' '}
                          {formatRupiah(
                            useAccountBalance ? row.accountRunningBalance : row.runningBalance
                          )}
                        </span>
                        {row.receipt_path && (
                          <button
                            type="button"
                            onClick={() => handleOpenReceipt(row.receipt_path)}
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700"
                          >
                            <Paperclip className="h-3 w-3" />
                            Lihat Nota
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop & Tablet Table (>= md) */}
            <div className="mt-5 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                    <th className="px-4 py-3">Tanggal & Akun</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Uraian Transaksi</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3 text-right">
                      {useAccountBalance ? 'Saldo Akun' : 'Saldo Berjalan'}
                    </th>
                    <th className="px-4 py-3 text-right">Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        Belum ada transaksi kas yang tercatat pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((row) => {
                      const accMeta = getAccountMeta(row.account_type);
                      return (
                        <tr key={row.id} className="hover:bg-emerald-50/40">
                          <td className="whitespace-nowrap px-4 py-3 text-xs">
                            <p className="font-semibold text-slate-700">
                              {formatDate(row.transaction_date)}
                            </p>
                            <span
                              className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${accMeta.badge}`}
                            >
                              {accMeta.shortLabel}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                row.type === 'pemasukan'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {row.category}
                            </span>
                            {row.ipl_bill_id && (
                              <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                                <Sparkles className="h-2.5 w-2.5" />
                                IPL
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">{row.description}</td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-right text-xs font-extrabold ${
                              row.type === 'pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {row.type === 'pemasukan' ? '+ ' : '- '}
                            {formatRupiah(row.amount)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-xs font-extrabold text-slate-900">
                            {formatRupiah(
                              useAccountBalance
                                ? row.accountRunningBalance
                                : row.runningBalance
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            {row.receipt_path ? (
                              <button
                                type="button"
                                onClick={() => handleOpenReceipt(row.receipt_path)}
                                className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700 hover:bg-sky-100"
                              >
                                <Paperclip className="h-3.5 w-3.5" />
                                <ExternalLink className="h-3 w-3" />
                              </button>
                            ) : (
                              <span className="text-xs text-slate-300">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Public General Tariff Rules (ART Pasal 4 — Opsi B) */}
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2 text-emerald-700">
          <CreditCard className="h-5 w-5" />
          <h2 className="text-lg font-extrabold text-slate-900">
            Ketentuan Umum Tarif Iuran IPL (ART Pasal 4)
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Informasi besaran iuran standar lingkungan RT 003 / RW 06 sesuai Anggaran Rumah Tangga.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {IPL_TARIFFS.map((t) => (
            <div
              key={t.key}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <p className="text-xs font-bold text-emerald-700">{t.label}</p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {formatRupiah(t.amount)}
                <span className="text-xs font-medium text-slate-500">/bln</span>
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{t.desc}</p>
            </div>
          ))}
        </div>

        {canViewCash ? (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div className="space-y-1">
              <p className="font-bold">{rtProfile?.bank_info}</p>
              <p>{rtProfile?.qris_note}</p>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <p>
              Jatuh tempo pembayaran IPL adalah tanggal 25 setiap bulan. Informasi nomor
              rekening/QRIS resmi RT 003 dan riwayat tagihan pribadi dapat dilihat setelah
              masuk akun warga RT 003 terverifikasi.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
