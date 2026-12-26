import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  LayoutDashboard,
  Megaphone,
  Wallet,
  Users,
  Receipt,
  FileCheck2,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  Lock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  ANNOUNCEMENT_CATEGORY_META,
  IPL_STATUS_META,
  LETTER_STATUS_META,
  OCCUPANCY_LABELS,
  REPORT_STATUS_META,
  REPORT_TYPE_LABELS,
  defaultTariffForOccupancy,
  formatDate,
  formatPeriodMonth,
  formatRupiah,
} from '../utils/format';
import {
  PERMISSION_MATRIX_ROWS,
  getPermissions,
  getRoleMeta,
} from '../utils/roles';
import CashLedgerManager from './CashLedgerManager';
import ResidentsManager from './ResidentsManager';

export default function AdminPanel({
  user,
  profile,
  rtProfile,
  officials,
  announcements,
  cashLedger,
  cashSummary,
  onRefreshPublic,
  onNotify,
}) {
  const perms = useMemo(() => getPermissions(profile?.role), [profile?.role]);
  const roleMeta = useMemo(() => getRoleMeta(profile?.role), [profile?.role]);

  const [subTab, setSubTab] = useState('ringkasan');
  const [loading, setLoading] = useState(false);

  const [households, setHouseholds] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [bills, setBills] = useState([]);
  const [letters, setLetters] = useState([]);
  const [reports, setReports] = useState([]);

  // Forms
  const [rtForm, setRtForm] = useState({
    total_kk: rtProfile?.total_kk ?? 43,
    total_male: rtProfile?.total_male ?? 54,
    total_female: rtProfile?.total_female ?? 65,
    stats_period: rtProfile?.stats_period ?? 'Februari 2026',
    phone_ketua: rtProfile?.phone_ketua ?? '',
    phone_sekretaris: rtProfile?.phone_sekretaris ?? '',
    bank_info: rtProfile?.bank_info ?? '',
    qris_note: rtProfile?.qris_note ?? '',
  });

  const [annForm, setAnnForm] = useState({
    title: '',
    category: 'pengumuman',
    doc_number: '',
    summary: '',
    content: '',
    event_date: '',
    event_location: '',
    is_pinned: false,
  });

  const [billPeriod, setBillPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [billStatusFilter, setBillStatusFilter] = useState('all');

  useEffect(() => {
    if (rtProfile) {
      setRtForm({
        total_kk: rtProfile.total_kk ?? 43,
        total_male: rtProfile.total_male ?? 54,
        total_female: rtProfile.total_female ?? 65,
        stats_period: rtProfile.stats_period ?? 'Februari 2026',
        phone_ketua: rtProfile.phone_ketua ?? '',
        phone_sekretaris: rtProfile.phone_sekretaris ?? '',
        bank_info: rtProfile.bank_info ?? '',
        qris_note: rtProfile.qris_note ?? '',
      });
    }
  }, [rtProfile]);

  const loadAdminData = useCallback(async () => {
    if (!user || !perms.isPengurus) return;
    setLoading(true);
    try {
      const tasks = [];

      tasks.push(
        perms.canViewHouseholds
          ? supabase.from('households').select('*').order('house_code', { ascending: true })
          : Promise.resolve({ data: [] })
      );
      tasks.push(
        perms.canManageAccounts || perms.isBendahara
          ? supabase.from('profiles').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [] })
      );
      tasks.push(
        perms.canViewIplBills
          ? supabase
              .from('ipl_bills')
              .select('*, households(house_code, head_of_family)')
              .order('period_month', { ascending: false })
          : Promise.resolve({ data: [] })
      );
      tasks.push(
        perms.canManageLetters
          ? supabase.from('letter_requests').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [] })
      );
      tasks.push(
        perms.canManageActivityReports
          ? supabase.from('resident_reports').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [] })
      );

      const [hRes, pRes, bRes, lRes, rRes] = await Promise.all(tasks);
      setHouseholds(hRes.data || []);
      setProfiles(pRes.data || []);
      setBills(bRes.data || []);
      setLetters(lRes.data || []);
      setReports(rRes.data || []);
    } catch (err) {
      onNotify?.(err.message || 'Gagal memuat data admin.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, perms, onNotify]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!user || !perms.isPengurus) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-3 text-xl font-extrabold text-slate-900">
            Akses Khusus Pengurus RT 003
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Halaman ini hanya dapat diakses oleh Ketua RT, Sekretaris, Bendahara, atau Bidang /
            Seksi Kegiatan yang telah ditetapkan.
          </p>
        </div>
      </div>
    );
  }

  // 1. Update RT Profile & Demographics (Ketua RT / Sekretaris) or Bank Info (Bendahara)
  const handleSaveRtProfile = async (e) => {
    e.preventDefault();
    try {
      const payload = perms.canEditRtProfile
        ? {
            total_kk: Number(rtForm.total_kk) || 0,
            total_male: Number(rtForm.total_male) || 0,
            total_female: Number(rtForm.total_female) || 0,
            stats_period: rtForm.stats_period.trim(),
            phone_ketua: rtForm.phone_ketua.trim(),
            phone_sekretaris: rtForm.phone_sekretaris.trim(),
            bank_info: rtForm.bank_info.trim(),
            qris_note: rtForm.qris_note.trim(),
          }
        : {
            bank_info: rtForm.bank_info.trim(),
            qris_note: rtForm.qris_note.trim(),
          };

      const { error } = await supabase.from('rt_profile').update(payload).eq('id', 1);
      if (error) throw error;
      await onRefreshPublic?.();
      onNotify?.(
        perms.canEditRtProfile
          ? 'Profil & statistik kependudukan RT 003 diperbarui.'
          : 'Informasi rekening & QRIS RT 003 diperbarui.',
        'success'
      );
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan profil RT.', 'error');
    }
  };

  // 2. Announcements CRUD (Ketua RT, Sekretaris, Seksi Kegiatan)
  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('announcements').insert({
        title: annForm.title.trim(),
        category: annForm.category,
        doc_number: annForm.doc_number.trim() || null,
        summary: annForm.summary.trim(),
        content: annForm.content.trim(),
        event_date: annForm.event_date ? new Date(annForm.event_date).toISOString() : null,
        event_location: annForm.event_location.trim() || null,
        is_pinned: annForm.is_pinned,
        is_published: true,
        created_by: user.id,
      });
      if (error) throw error;
      setAnnForm({
        title: '',
        category: perms.isSeksi ? 'agenda' : 'pengumuman',
        doc_number: '',
        summary: '',
        content: '',
        event_date: '',
        event_location: '',
        is_pinned: false,
      });
      await onRefreshPublic?.();
      onNotify?.('Informasi berhasil diterbitkan.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Gagal menerbitkan pengumuman.', 'error');
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    try {
      const { error } = await supabase.from('announcements').delete().eq('id', id);
      if (error) throw error;
      await onRefreshPublic?.();
      onNotify?.('Pengumuman dihapus.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Gagal menghapus pengumuman.', 'error');
    }
  };

  // 5. IPL Bills generation & verification (Ketua RT & Bendahara ONLY)
  const handleGenerateMonthlyBills = async () => {
    if (!billPeriod || households.length === 0) {
      onNotify?.('Tambahkan unit rumah terlebih dahulu sebelum membuat tagihan.', 'error');
      return;
    }
    try {
      const dueDate = `${billPeriod}-25`;
      const rows = households.map((h) => ({
        household_id: h.id,
        period_month: billPeriod,
        amount: h.monthly_ipl_tariff || 100000,
        due_date: dueDate,
        status: 'belum_bayar',
      }));
      const { error } = await supabase
        .from('ipl_bills')
        .upsert(rows, { onConflict: 'household_id,period_month', ignoreDuplicates: true });
      if (error) throw error;
      onNotify?.(
        `Tagihan IPL periode ${formatPeriodMonth(billPeriod)} berhasil dibuat untuk ${rows.length} unit rumah.`,
        'success'
      );
      await loadAdminData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuat tagihan bulanan.', 'error');
    }
  };

  const handleUpdateBillStatus = async (billId, newStatus, paymentMethod = null) => {
    try {
      const payload = {
        status: newStatus,
        verified_by: newStatus === 'lunas' ? user.id : null,
      };
      if (newStatus === 'lunas') {
        payload.paid_at = new Date().toISOString();
        if (paymentMethod) {
          payload.payment_method = paymentMethod;
        }
      }
      const { error } = await supabase.from('ipl_bills').update(payload).eq('id', billId);
      if (error) throw error;
      onNotify?.(
        newStatus === 'lunas'
          ? 'Tagihan diverifikasi Lunas & otomatis tercatat di Buku Kas RT (Iuran Warga).'
          : `Status tagihan diperbarui menjadi "${IPL_STATUS_META[newStatus]?.label}".`,
        'success'
      );
      await Promise.all([loadAdminData(), onRefreshPublic?.()]);
    } catch (err) {
      onNotify?.(err.message || 'Gagal memperbarui status tagihan.', 'error');
    }
  };

  // 6. Letters & Reports review
  const handleUpdateLetter = async (letterId, status, letterNumber, adminNotes) => {
    try {
      const { error } = await supabase
        .from('letter_requests')
        .update({
          status,
          letter_number: letterNumber?.trim() || null,
          admin_notes: adminNotes?.trim() || null,
        })
        .eq('id', letterId);
      if (error) throw error;
      onNotify?.('Status permohonan surat diperbarui.', 'success');
      await loadAdminData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal memperbarui surat.', 'error');
    }
  };

  const handleUpdateReport = async (reportId, status, adminResponse) => {
    try {
      const { error } = await supabase
        .from('resident_reports')
        .update({
          status,
          admin_response: adminResponse?.trim() || null,
        })
        .eq('id', reportId);
      if (error) throw error;
      onNotify?.('Tindak lanjut laporan warga disimpan.', 'success');
      await loadAdminData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal memperbarui laporan.', 'error');
    }
  };

  const pendingLetters = letters.filter((l) => l.status === 'diajukan').length;
  const pendingBills = bills.filter((b) => b.status === 'menunggu_verifikasi').length;
  const newReports = reports.filter((r) => r.status === 'baru').length;
  const filteredBills = bills.filter((b) =>
    billStatusFilter === 'all' ? true : b.status === billStatusFilter
  );

  // Build visible admin tabs strictly per role (with crisp labels & subtitles for balanced grid)
  const tabs = [
    {
      id: 'ringkasan',
      label: 'Ringkasan',
      subtitle: 'Kewenangan & Profil',
      icon: LayoutDashboard,
    },
  ];

  if (perms.canManageAnnouncements) {
    tabs.push({
      id: 'pengumuman',
      label: 'Pengumuman',
      subtitle: 'Berita & Agenda',
      icon: Megaphone,
    });
  }
  if (perms.canViewCashLedger) {
    tabs.push({
      id: 'kas',
      label: perms.canManageCashLedger ? 'Buku Kas RT' : 'Pantau Kas',
      subtitle: 'Tunai & Bank/QRIS',
      icon: Wallet,
      readOnly: !perms.canManageCashLedger,
    });
  }
  if (perms.canViewHouseholds) {
    tabs.push({
      id: 'warga',
      label: perms.canManageAccounts ? 'Warga & KK' : 'Unit Rumah',
      subtitle: perms.canManageAccounts ? 'Data KK & Jabatan' : 'Daftar & Tarif IPL',
      icon: Users,
    });
  }
  if (perms.canViewIplBills) {
    tabs.push({
      id: 'ipl',
      label: perms.canManageIplBills ? 'Tagihan IPL' : 'Pantau IPL',
      subtitle: 'Verifikasi Iuran',
      icon: Receipt,
      badge: perms.canManageIplBills ? pendingBills : 0,
      readOnly: !perms.canManageIplBills,
    });
  }
  if (perms.canManageLetters || perms.canManageActivityReports) {
    tabs.push({
      id: 'layanan',
      label: perms.canManageLetters ? 'Surat & Lapor' : 'Aspirasi',
      subtitle: perms.canManageLetters ? 'Layanan Warga' : 'Kegiatan & Saran',
      icon: FileCheck2,
      badge: (perms.canManageLetters ? pendingLetters : 0) + newReports,
    });
  }

  const gridColsClass =
    tabs.length >= 6
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
      : tabs.length === 5
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
      : tabs.length === 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : tabs.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2';

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-teal-800 to-emerald-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-12 h-56 w-56 rounded-full bg-emerald-300/15 blur-3xl" />

        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-teal-50 backdrop-blur-sm">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-200" />
                <span>Panel Pengurus RT 003 / RW 06</span>
              </span>
              <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-extrabold text-emerald-100 ring-1 ring-emerald-300/40">
                Jabatan: {roleMeta.label}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Dasbor {roleMeta.label}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-teal-100/95 sm:text-sm">
              Masuk sebagai <strong className="text-white">{profile?.full_name}</strong> —{' '}
              {roleMeta.scope}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              loadAdminData();
              onRefreshPublic?.();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <RefreshCw className="h-4 w-4" />
            Muat Ulang Data
          </button>
        </div>
      </div>

      {/* Sleek Symmetrical Dashboard Card Navigation */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-2 shadow-sm">
        <div className={`grid gap-2 ${gridColsClass}`}>
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-900/15'
                    : 'bg-slate-50/70 text-slate-700 hover:bg-emerald-50/80 hover:text-emerald-900'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-emerald-700 shadow-2xs ring-1 ring-emerald-100 group-hover:bg-emerald-600 group-hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <p className="truncate text-xs font-extrabold sm:text-[13px]">{t.label}</p>
                    {t.readOnly && (
                      <Eye
                        className={`h-3 w-3 shrink-0 ${
                          active ? 'text-teal-200' : 'text-slate-400'
                        }`}
                        title="Mode Pantau Saja"
                      />
                    )}
                  </div>
                  <p
                    className={`truncate text-[10px] font-medium ${
                      active ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    {t.subtitle}
                  </p>
                </div>
                {t.badge > 0 && (
                  <span
                    className={`absolute right-2 top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold shadow-xs ${
                      active
                        ? 'bg-amber-300 text-emerald-950'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Memuat data panel pengurus...
        </div>
      )}

      {/* SUBTAB 1: RINGKASAN, KEWENANGAN & PROFIL RT */}
      {subTab === 'ringkasan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {perms.canViewHouseholds && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold text-slate-500">Unit Rumah Terdaftar</p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">{households.length}</p>
              </div>
            )}
            {perms.canViewIplBills && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
                <p className="text-xs font-bold text-amber-800">Konfirmasi IPL Menunggu</p>
                <p className="mt-2 text-3xl font-extrabold text-amber-900">{pendingBills}</p>
              </div>
            )}
            {perms.canManageLetters && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 shadow-sm">
                <p className="text-xs font-bold text-sky-800">Permohonan Surat Baru</p>
                <p className="mt-2 text-3xl font-extrabold text-sky-900">{pendingLetters}</p>
              </div>
            )}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
              <p className="text-xs font-bold text-emerald-800">Saldo Kas RT</p>
              <p className="mt-2 text-xl font-extrabold text-emerald-900">
                {formatRupiah(cashSummary.balance)}
              </p>
            </div>
            {perms.isSeksi && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 shadow-sm">
                <p className="text-xs font-bold text-sky-800">Aspirasi / Pengaduan Baru</p>
                <p className="mt-2 text-3xl font-extrabold text-sky-900">{newReports}</p>
              </div>
            )}
          </div>

          {/* Permission Matrix (AD Pasal 11) */}
          <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Matriks Pembagian Kewenangan Pengurus RT 003 (AD Pasal 11)
                </h2>
                <p className="text-xs text-slate-500">
                  Pemisahan fungsi (*segregation of duties*) diterapkan langsung di tampilan
                  dan database Supabase (RLS).
                </p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-extrabold ${roleMeta.badge}`}
              >
                Peran Anda: {roleMeta.label}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <th className="px-3 py-2.5">Modul / Fungsi</th>
                    <th className="px-3 py-2.5">Ketua RT</th>
                    <th className="px-3 py-2.5">Sekretaris</th>
                    <th className="px-3 py-2.5">Bendahara</th>
                    <th className="px-3 py-2.5">Seksi Kegiatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PERMISSION_MATRIX_ROWS.map((row) => (
                    <tr key={row.module}>
                      <td className="px-3 py-2.5 font-bold text-slate-800">{row.module}</td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-700">
                        {row.ketua_rt}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{row.sekretaris}</td>
                      <td className="px-3 py-2.5 text-slate-700">{row.bendahara}</td>
                      <td className="px-3 py-2.5 text-slate-700">{row.seksi_kegiatan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 rounded-xl bg-indigo-50 px-3.5 py-2 text-[11px] text-indigo-900">
              <strong>Catatan:</strong> Peran khusus <strong>Administrator Sistem</strong>{' '}
              memiliki akses penuh untuk keperluan pengembangan, konfigurasi, dan pemeliharaan
              teknis website di luar 4 jabatan kepengurusan di atas.
            </p>
          </div>

          {/* RT Profile Edit Form (Ketua RT / Sekretaris full, Bendahara bank/QRIS only) */}
          {perms.canEditBankInfo && (
            <form
              onSubmit={handleSaveRtProfile}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-extrabold text-slate-900">
                {perms.canEditRtProfile
                  ? 'Perbarui Statistik Kependudukan & Info RT 003'
                  : 'Perbarui Informasi Rekening & QRIS Pembayaran IPL (Wewenang Bendahara)'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {perms.canEditRtProfile
                  ? 'Dapat diubah oleh Ketua RT dan Sekretaris RT.'
                  : 'Bendahara hanya dapat mengubah informasi rekening dan catatan QRIS.'}
              </p>

              {perms.canEditRtProfile && (
                <>
                  <div className="mt-4 grid gap-4 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Jumlah KK
                      </label>
                      <input
                        type="number"
                        value={rtForm.total_kk}
                        onChange={(e) => setRtForm({ ...rtForm, total_kk: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Laki-laki
                      </label>
                      <input
                        type="number"
                        value={rtForm.total_male}
                        onChange={(e) => setRtForm({ ...rtForm, total_male: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Perempuan
                      </label>
                      <input
                        type="number"
                        value={rtForm.total_female}
                        onChange={(e) => setRtForm({ ...rtForm, total_female: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Periode Rekap
                      </label>
                      <input
                        type="text"
                        value={rtForm.stats_period}
                        onChange={(e) => setRtForm({ ...rtForm, stats_period: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        No. HP Ketua RT
                      </label>
                      <input
                        type="text"
                        value={rtForm.phone_ketua}
                        onChange={(e) => setRtForm({ ...rtForm, phone_ketua: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        No. HP Sekretaris RT
                      </label>
                      <input
                        type="text"
                        value={rtForm.phone_sekretaris}
                        onChange={(e) =>
                          setRtForm({ ...rtForm, phone_sekretaris: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="mt-4 grid gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Informasi Rekening / QRIS Pembayaran IPL
                  </label>
                  <input
                    type="text"
                    value={rtForm.bank_info}
                    onChange={(e) => setRtForm({ ...rtForm, bank_info: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Catatan Mekanisme Pembayaran
                  </label>
                  <textarea
                    rows={2}
                    value={rtForm.qris_note}
                    onChange={(e) => setRtForm({ ...rtForm, qris_note: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="mt-4 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
              >
                Simpan Perubahan
              </button>
            </form>
          )}
        </div>
      )}

      {/* SUBTAB 2: KELOLA PENGUMUMAN & AGENDA */}
      {subTab === 'pengumuman' && perms.canManageAnnouncements && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateAnnouncement}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
          >
            <h2 className="text-lg font-extrabold text-slate-900">
              Terbitkan Pengumuman / Agenda Baru
            </h2>
            <p className="text-xs text-slate-500">
              Wewenang: Ketua RT, Sekretaris RT, dan Bidang / Seksi Kegiatan.
            </p>
            <input
              type="text"
              required
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              placeholder="Judul Pengumuman / Agenda Kegiatan *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={annForm.category}
                onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="pengumuman">Pengumuman</option>
                <option value="surat_edaran">Surat Edaran</option>
                <option value="berita">Berita RT</option>
                <option value="agenda">Agenda Kegiatan</option>
              </select>
              <input
                type="text"
                value={annForm.doc_number}
                onChange={(e) => setAnnForm({ ...annForm, doc_number: e.target.value })}
                placeholder="No. Surat (opsional)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={annForm.summary}
              onChange={(e) => setAnnForm({ ...annForm, summary: e.target.value })}
              placeholder="Ringkasan singkat *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              rows={4}
              required
              value={annForm.content}
              onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
              placeholder="Isi lengkap pengumuman / jadwal kegiatan *"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="datetime-local"
                value={annForm.event_date}
                onChange={(e) => setAnnForm({ ...annForm, event_date: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={annForm.event_location}
                onChange={(e) => setAnnForm({ ...annForm, event_location: e.target.value })}
                placeholder="Lokasi kegiatan (opsional)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={annForm.is_pinned}
                onChange={(e) => setAnnForm({ ...annForm, is_pinned: e.target.checked })}
                className="rounded border-slate-300 text-emerald-600"
              />
              Sematkan sebagai informasi penting (tampil paling atas)
            </label>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Publikasikan Sekarang
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="text-lg font-extrabold text-slate-900">
              Daftar Informasi Terbit ({announcements.length})
            </h2>
            <div className="mt-4 divide-y divide-slate-100">
              {announcements.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-3 py-3.5">
                  <div>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                        ANNOUNCEMENT_CATEGORY_META[a.category]?.badge || ''
                      }`}
                    >
                      {ANNOUNCEMENT_CATEGORY_META[a.category]?.label || a.category}
                    </span>
                    <p className="mt-1 text-sm font-bold text-slate-900">{a.title}</p>
                    <p className="text-xs text-slate-500">{formatDate(a.published_at)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAnnouncement(a.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Hapus"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: BUKU KAS RT (Write: Bendahara & Ketua RT ONLY; Read: all pengurus) */}
      {subTab === 'kas' && perms.canViewCashLedger && (
        <CashLedgerManager
          user={user}
          perms={perms}
          roleMeta={roleMeta}
          rtProfile={rtProfile}
          officials={officials}
          cashLedger={cashLedger}
          onRefreshPublic={onRefreshPublic}
          onNotify={onNotify}
        />
      )}

      {/* SUBTAB 4: WARGA, UNIT RUMAH, DATA KK, IMPOR CSV, MUTASI & JABATAN */}
      {subTab === 'warga' && perms.canViewHouseholds && (
        <ResidentsManager
          user={user}
          perms={perms}
          rtProfile={rtProfile}
          officials={officials}
          households={households}
          profiles={profiles}
          onReloadAdmin={loadAdminData}
          onRefreshPublic={onRefreshPublic}
          onNotify={onNotify}
        />
      )}

      {/* SUBTAB 5: TAGIHAN & VERIFIKASI IPL (Write: Bendahara & Ketua RT; Monitor: Sekretaris) */}
      {subTab === 'ipl' && perms.canViewIplBills && (
        <div className="space-y-5">
          {perms.canManageIplBills ? (
            <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Terbitkan Tagihan IPL Bulanan (Wewenang Bendahara & Ketua RT)
                </h2>
                <p className="text-xs text-slate-600">
                  Membuat tagihan otomatis jatuh tempo tanggal 25 untuk seluruh{' '}
                  {households.length} unit rumah terdaftar.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={billPeriod}
                  onChange={(e) => setBillPeriod(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                />
                <button
                  type="button"
                  onClick={handleGenerateMonthlyBills}
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800"
                >
                  Terbitkan Tagihan
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
              <Eye className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-extrabold">Mode Pemantauan (Sekretaris RT)</p>
                <p className="mt-0.5">
                  Sekretaris dapat memantau status tunggakan warga untuk keperluan verifikasi
                  layanan surat pengantar (ART Pasal 5). Penerbitan tagihan dan verifikasi
                  pembayaran lunas merupakan kewenangan <strong>Bendahara RT</strong> dan{' '}
                  <strong>Ketua RT</strong>.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-slate-900">
                Daftar Tagihan & Status IPL Per Rumah ({filteredBills.length})
              </h2>
              <select
                value={billStatusFilter}
                onChange={(e) => setBillStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Semua Status</option>
                <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
                <option value="belum_bayar">Belum Bayar</option>
                <option value="tunggakan">Tunggakan</option>
                <option value="lunas">Lunas</option>
              </select>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <th className="px-3 py-2.5">Unit / KK</th>
                    <th className="px-3 py-2.5">Periode</th>
                    <th className="px-3 py-2.5">Nominal</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Bukti / Referensi</th>
                    {perms.canManageIplBills && (
                      <th className="px-3 py-2.5 text-right">Aksi Bendahara</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBills.length === 0 ? (
                    <tr>
                      <td
                        colSpan={perms.canManageIplBills ? 6 : 5}
                        className="py-6 text-center text-slate-400"
                      >
                        Belum ada tagihan pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredBills.map((b) => {
                      const meta = IPL_STATUS_META[b.status] || IPL_STATUS_META.belum_bayar;
                      return (
                        <tr key={b.id}>
                          <td className="px-3 py-3">
                            <p className="font-bold text-slate-900">
                              {b.households?.house_code || '-'}
                            </p>
                            <p className="text-slate-500">{b.households?.head_of_family}</p>
                          </td>
                          <td className="px-3 py-3 font-semibold">
                            {formatPeriodMonth(b.period_month)}
                          </td>
                          <td className="px-3 py-3 font-bold">{formatRupiah(b.amount)}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-slate-600">
                            {b.payment_reference
                              ? `${b.payment_method}: ${b.payment_reference}`
                              : '-'}
                          </td>
                          {perms.canManageIplBills && (
                            <td className="px-3 py-3 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1">
                                {b.status !== 'lunas' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateBillStatus(
                                          b.id,
                                          'lunas',
                                          b.payment_method || 'Transfer Bank / QRIS'
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-700"
                                      title="Verifikasi Lunas (masuk Rekening Bank / QRIS sesuai metode bayar)"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Lunas Bank
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateBillStatus(b.id, 'lunas', 'Tunai')
                                      }
                                      className="rounded-lg bg-amber-100 px-2 py-1 font-bold text-amber-800 hover:bg-amber-200"
                                      title="Verifikasi Lunas via Tunai (masuk Kas Tunai)"
                                    >
                                      Lunas Tunai
                                    </button>
                                  </>
                                )}
                                {b.status !== 'tunggakan' && b.status !== 'lunas' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateBillStatus(b.id, 'tunggakan')}
                                    className="rounded-lg bg-rose-100 px-2 py-1 font-bold text-rose-700 hover:bg-rose-200"
                                  >
                                    Tunggakan
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-3 rounded-xl bg-indigo-50 px-3.5 py-2 text-[11px] text-indigo-900">
              <strong>Catatan:</strong> Peran khusus <strong>Administrator Sistem</strong>{' '}
              memiliki akses penuh untuk keperluan pengembangan, konfigurasi, dan pemeliharaan
              teknis website di luar 4 jabatan kepengurusan di atas.
            </p>
          </div>
        </div>
      )}

      {/* SUBTAB 6: SURAT & LAPORAN WARGA */}
      {subTab === 'layanan' && (perms.canManageLetters || perms.canManageActivityReports) && (
        <div
          className={`grid gap-6 ${
            perms.canManageLetters ? 'lg:grid-cols-2' : 'lg:grid-cols-1'
          }`}
        >
          {perms.canManageLetters && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-slate-900">
                Permohonan Surat Masuk ({letters.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Wewenang Ketua RT & Sekretaris RT.
              </p>
              <div className="mt-4 space-y-4">
                {letters.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    Belum ada permohonan surat dari warga.
                  </p>
                ) : (
                  letters.map((l) => (
                    <LetterAdminCard key={l.id} letter={l} onUpdate={handleUpdateLetter} />
                  ))
                )}
              </div>
            </div>
          )}

          {perms.canManageActivityReports && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-slate-900">
                {perms.canManageAllReports
                  ? `Laporan Tamu, Warga Baru & Aspirasi (${reports.length})`
                  : `Aspirasi & Pengaduan Lingkungan (${reports.length})`}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {perms.canManageAllReports
                  ? 'Seluruh laporan administratif, tamu menginap, dan aspirasi warga.'
                  : 'Khusus aspirasi & pengaduan kegiatan lingkungan (laporan identitas tamu tetap dijaga kerahasiaannya pada Ketua RT & Sekretaris).'}
              </p>
              <div className="mt-4 space-y-4">
                {reports.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    Belum ada laporan masuk.
                  </p>
                ) : (
                  reports.map((r) => (
                    <ReportAdminCard key={r.id} report={r} onUpdate={handleUpdateReport} />
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LetterAdminCard({ letter, onUpdate }) {
  const [status, setStatus] = useState(letter.status);
  const [letterNumber, setLetterNumber] = useState(letter.letter_number || '');
  const [notes, setNotes] = useState(letter.admin_notes || '');
  const meta = LETTER_STATUS_META[letter.status] || LETTER_STATUS_META.diajukan;

  return (
    <div className="rounded-2xl border border-slate-200 p-4 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-slate-900">{letter.letter_type}</p>
          <p className="text-slate-500">
            Pemohon: <strong>{letter.applicant_name}</strong> ({letter.house_address}) •{' '}
            {formatDate(letter.created_at)}
          </p>
        </div>
        <span className={`rounded-full border px-2 py-0.5 font-bold ${meta.badge}`}>
          {meta.label}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-700">{letter.purpose}</p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5"
        >
          <option value="diajukan">Diajukan</option>
          <option value="diproses">Sedang Diproses</option>
          <option value="selesai">Selesai</option>
          <option value="ditolak">Ditolak</option>
        </select>
        <input
          type="text"
          value={letterNumber}
          onChange={(e) => setLetterNumber(e.target.value)}
          placeholder="Nomor Surat (mis: 012/SP-RT003/XII/2026)"
          className="rounded-lg border border-slate-200 px-2.5 py-1.5"
        />
      </div>
      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Catatan untuk warga (mis: surat siap diambil di Jl. Gitar E/11)"
          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5"
        />
        <button
          type="button"
          onClick={() => onUpdate(letter.id, status, letterNumber, notes)}
          className="rounded-lg bg-teal-700 px-3 py-1.5 font-bold text-white hover:bg-teal-800"
        >
          Simpan
        </button>
      </div>
    </div>
  );
}

function ReportAdminCard({ report, onUpdate }) {
  const [status, setStatus] = useState(report.status);
  const [response, setResponse] = useState(report.admin_response || '');
  const meta = REPORT_STATUS_META[report.status] || REPORT_STATUS_META.baru;

  return (
    <div className="rounded-2xl border border-slate-200 p-4 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-bold text-teal-700">
            {REPORT_TYPE_LABELS[report.report_type] || report.report_type}
          </span>
          <p className="text-sm font-bold text-slate-900">{report.subject}</p>
          <p className="text-slate-500">
            Pelapor: <strong>{report.reporter_name}</strong> ({report.house_address}) •{' '}
            {formatDate(report.created_at)}
          </p>
        </div>
        <span className={`rounded-full border px-2 py-0.5 font-bold ${meta.badge}`}>
          {meta.label}
        </span>
      </div>
      <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{report.details}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5"
        >
          <option value="baru">Baru Masuk</option>
          <option value="ditinjau">Sedang Ditinjau</option>
          <option value="selesai">Selesai</option>
        </select>
        <input
          type="text"
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          placeholder="Tanggapan pengurus untuk pelapor..."
          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5"
        />
        <button
          type="button"
          onClick={() => onUpdate(report.id, status, response)}
          className="rounded-lg bg-teal-700 px-3 py-1.5 font-bold text-white hover:bg-teal-800"
        >
          Simpan
        </button>
      </div>
    </div>
  );
}
