import { useMemo, useState } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Lock,
  Info,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import {
  IPL_TARIFFS,
  formatDate,
  formatPeriodMonth,
  formatRupiah,
} from '../utils/format';

export default function FinancePage({
  rtProfile,
  cashLedger,
  cashSummary,
  user,
  onNavigate,
  onOpenAuth,
}) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');

  const periods = useMemo(() => {
    const unique = Array.from(new Set(cashLedger.map((r) => r.period_month))).sort(
      (a, b) => (a < b ? 1 : -1)
    );
    return unique;
  }, [cashLedger]);

  const filtered = useMemo(() => {
    return cashLedger.filter((row) => {
      if (typeFilter !== 'all' && row.type !== typeFilter) return false;
      if (periodFilter !== 'all' && row.period_month !== periodFilter) return false;
      return true;
    });
  }, [cashLedger, typeFilter, periodFilter]);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
          <Wallet className="h-4 w-4" />
          <span>Transparansi Keuangan RT 003 / RW 06</span>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Laporan Kas RT & Ketentuan Iuran IPL
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Sesuai Anggaran Dasar Pasal 7 ayat 3, laporan arus kas umum RT disajikan secara
          terbuka. Demi menjaga privasi, rincian status pembayaran & tunggakan per unit rumah
          hanya tersedia secara pribadi di Portal Warga.
        </p>

        {/* KPI Cards */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                Total Pemasukan Kas
              </span>
              <TrendingUp className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-900">
              {formatRupiah(cashSummary.income)}
            </p>
          </div>

          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-rose-700">
                Total Pengeluaran Kas
              </span>
              <TrendingDown className="h-5 w-5 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-rose-900">
              {formatRupiah(cashSummary.expense)}
            </p>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-emerald-700 to-teal-700 p-5 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-100">
                Saldo Kas RT Saat Ini
              </span>
              <Wallet className="h-5 w-5 text-emerald-200" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{formatRupiah(cashSummary.balance)}</p>
          </div>
        </div>
      </div>

      {/* Private IPL CTA */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50/80 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Ingin Cek Tagihan / Tunggakan IPL Rumah Anda?
            </h2>
            <p className="text-sm text-slate-600">
              Informasi tunggakan & bukti transfer IPL bersifat rahasia per keluarga. Masuk ke
              Portal Warga untuk melihat riwayat IPL rumah Anda dan mengirim konfirmasi bayar.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => (user ? onNavigate('portal-warga') : onOpenAuth('login'))}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
        >
          <span>{user ? 'Cek IPL Saya' : 'Masuk Portal Warga'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Cash Ledger Table */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Buku Kas Umum RT 003 (Agregat)
            </h2>
            <p className="text-xs text-slate-500">
              Menampilkan pemasukan kolektif dan pengeluaran operasional RT
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Semua Periode</option>
              {periods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriodMonth(p)}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="all">Semua Jenis</option>
              <option value="pemasukan">Pemasukan</option>
              <option value="pengeluaran">Pengeluaran</option>
            </select>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Uraian Transaksi</th>
                <th className="px-4 py-3 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    Belum ada transaksi pada filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-emerald-50/40">
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600">
                      {formatDate(row.transaction_date)}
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
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.description}</td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-bold ${
                        row.type === 'pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.type === 'pemasukan' ? '+ ' : '- '}
                      {formatRupiah(row.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* IPL Tariff Rules (ART Pasal 4) */}
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2 text-emerald-700">
          <CreditCard className="h-5 w-5" />
          <h2 className="text-lg font-extrabold text-slate-900">
            Ketentuan Tarif & Pembayaran IPL (ART Pasal 4)
          </h2>
        </div>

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

        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <div className="space-y-1">
            <p className="font-bold">{rtProfile?.bank_info}</p>
            <p>{rtProfile?.qris_note}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
