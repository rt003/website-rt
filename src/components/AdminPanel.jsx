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
  BellRing,
  QrCode,
  Upload,
  Building2,
  Palette,
  Check,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  DEFAULT_SITE_THEME,
  SITE_THEMES,
  applySiteTheme,
} from '../utils/themes';
import {
  getSignedQrisImageUrl,
  removeOfficialQrisImage,
  uploadOfficialQrisImage,
} from '../utils/payment';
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
import IplBillsManager from './IplBillsManager';
import SecretariatManager from './SecretariatManager';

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

  // Private Payment Channel Config (Bank Account & Official QRIS — verified RT 003 only)
  const [paymentForm, setPaymentForm] = useState({
    bank_name: '',
    account_number: '',
    account_holder: '',
    qris_image_path: null,
    qris_merchant_name: 'Kas RT 003 / RW 06 Taman Cipondoh Permai',
    payment_instructions: '',
  });
  const [qrisPreviewUrl, setQrisPreviewUrl] = useState(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [uploadingQris, setUploadingQris] = useState(false);
  const [savingThemeId, setSavingThemeId] = useState(null);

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
      tasks.push(
        perms.canEditBankInfo || perms.canEditRtProfile
          ? supabase.from('rt_payment_channels').select('*').eq('id', 1).maybeSingle()
          : Promise.resolve({ data: null })
      );

      const [hRes, pRes, bRes, lRes, rRes, payRes] = await Promise.all(tasks);
      setHouseholds(hRes.data || []);
      setProfiles(pRes.data || []);
      setBills(bRes.data || []);
      setLetters(lRes.data || []);
      setReports(rRes.data || []);

      if (payRes?.data) {
        const pc = payRes.data;
        setPaymentForm({
          bank_name: pc.bank_name || '',
          account_number: pc.account_number || '',
          account_holder: pc.account_holder || '',
          qris_image_path: pc.qris_image_path || null,
          qris_merchant_name:
            pc.qris_merchant_name || 'Kas RT 003 / RW 06 Taman Cipondoh Permai',
          payment_instructions: pc.payment_instructions || '',
        });
        if (pc.qris_image_path) {
          getSignedQrisImageUrl(pc.qris_image_path)
            .then((u) => setQrisPreviewUrl(u))
            .catch(() => setQrisPreviewUrl(null));
        } else {
          setQrisPreviewUrl(null);
        }
      }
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

  // 1B. Update Private Bank Account & Official QRIS (Bendahara, Ketua RT, Sekretaris)
  const handleSavePaymentChannel = async (e) => {
    e.preventDefault();
    setSavingPayment(true);
    try {
      const { error } = await supabase.from('rt_payment_channels').upsert(
        {
          id: 1,
          bank_name: paymentForm.bank_name.trim(),
          account_number: paymentForm.account_number.trim(),
          account_holder: paymentForm.account_holder.trim(),
          qris_merchant_name:
            paymentForm.qris_merchant_name.trim() ||
            'Kas RT 003 / RW 06 Taman Cipondoh Permai',
          payment_instructions: paymentForm.payment_instructions.trim(),
          qris_image_path: paymentForm.qris_image_path || null,
          updated_by: user?.id || null,
        },
        { onConflict: 'id' }
      );
      if (error) throw error;
      onNotify?.(
        'Info Rekening Kas & QRIS resmi (privat warga RT 003) berhasil diperbarui.',
        'success'
      );
      await loadAdminData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan info rekening & QRIS.', 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleUploadQrisFile = async (file) => {
    if (!file) return;
    setUploadingQris(true);
    try {
      const oldPath = paymentForm.qris_image_path;
      const newPath = await uploadOfficialQrisImage(file);
      const { error } = await supabase.from('rt_payment_channels').upsert(
        {
          id: 1,
          qris_image_path: newPath,
          updated_by: user?.id || null,
        },
        { onConflict: 'id' }
      );
      if (error) throw error;
      if (oldPath && oldPath !== newPath) {
        await removeOfficialQrisImage(oldPath).catch(() => {});
      }
      const signed = await getSignedQrisImageUrl(newPath);
      setPaymentForm((prev) => ({ ...prev, qris_image_path: newPath }));
      setQrisPreviewUrl(signed);
      onNotify?.(
        'Gambar QRIS resmi RT 003 berhasil diunggah secara privat (khusus warga terverifikasi).',
        'success'
      );
    } catch (err) {
      onNotify?.(err.message || 'Gagal mengunggah gambar QRIS.', 'error');
    } finally {
      setUploadingQris(false);
    }
  };

  const handleRemoveQrisFile = async () => {
    if (!paymentForm.qris_image_path) return;
    if (!window.confirm('Hapus gambar QRIS resmi dari Portal Warga?')) return;
    try {
      const oldPath = paymentForm.qris_image_path;
      const { error } = await supabase
        .from('rt_payment_channels')
        .update({ qris_image_path: null, updated_by: user?.id || null })
        .eq('id', 1);
      if (error) throw error;
      await removeOfficialQrisImage(oldPath).catch(() => {});
      setPaymentForm((prev) => ({ ...prev, qris_image_path: null }));
      setQrisPreviewUrl(null);
      onNotify?.('Gambar QRIS berhasil dihapus.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Gagal menghapus gambar QRIS.', 'error');
    }
  };

  // 1C. Switch Global Site Theme (Ketua RT, Sekretaris, Super Admin)
  const handleSelectSiteTheme = async (themeId) => {
    if (!perms.canEditRtProfile) return;
    setSavingThemeId(themeId);
    applySiteTheme(themeId);
    try {
      const { error } = await supabase
        .from('rt_profile')
        .update({ site_theme: themeId })
        .eq('id', 1);
      if (error) throw error;
      await onRefreshPublic?.();
      const chosen = SITE_THEMES.find((t) => t.id === themeId);
      onNotify?.(
        `Tema website berhasil diubah ke "${chosen?.name || themeId}" untuk seluruh pengunjung.`,
        'success'
      );
    } catch (err) {
      applySiteTheme(rtProfile?.site_theme || DEFAULT_SITE_THEME);
      onNotify?.(err.message || 'Gagal mengganti tema website.', 'error');
    } finally {
      setSavingThemeId(null);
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

  const pendingLetters = letters.filter((l) => l.status === 'diajukan').length;
  const waitingTtdLetters = letters.filter((l) => l.status === 'menunggu_ttd').length;
  const pendingBills = bills.filter((b) => b.status === 'menunggu_verifikasi').length;
  const newReports = reports.filter((r) => r.status === 'baru').length;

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
      label: perms.canManageLetters ? 'Sekretariat' : 'Aspirasi',
      subtitle: perms.canManageLetters ? 'Surat, Agenda & Kinerja' : 'Saran & Kinerja',
      icon: FileCheck2,
      badge:
        (perms.canManageLetters ? pendingLetters + waitingTtdLetters : 0) + newReports,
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

      {/* Notifikasi Khusus Ketua RT & Sekretaris: Surat Sudah Diparaf Menunggu TTD Ketua RT */}
      {perms.canManageLetters && waitingTtdLetters > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-emerald-50/70 px-4 py-3.5 shadow-sm sm:px-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                Notifikasi Workflow Tanda Tangan Ketua RT
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                Ada <span className="text-indigo-700">{waitingTtdLetters} surat warga</span> yang
                sudah diverifikasi, dicetak &amp; diparaf Sekretaris — Menunggu Tanda Tangan &amp;
                Stempel Ketua RT.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('layanan')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Buka Daftar Menunggu TTD →
          </button>
        </div>
      )}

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

          {/* RT Profile Public Stats Edit Form (Ketua RT & Sekretaris) */}
          {perms.canEditRtProfile && (
            <form
              onSubmit={handleSaveRtProfile}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-extrabold text-slate-900">
                Perbarui Statistik Kependudukan &amp; Kontak Publik RT 003
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Dapat diubah oleh Ketua RT dan Sekretaris RT (ditampilkan di Beranda Publik).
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

              {perms.canEditRtProfile && (
                <button
                  type="submit"
                  className="mt-4 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
                >
                  Simpan Profil Publik RT
                </button>
              )}
            </form>
          )}

          {/* Global Site Theme Switcher (Ketua RT, Sekretaris, Super Admin) */}
          {perms.canEditRtProfile && (
            <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
                    <Palette className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Tema Warna Tampilan Website RT 003
                    </h2>
                    <p className="text-xs text-slate-500">
                      Klik palet di bawah untuk mengganti warna seluruh halaman secara serentak bagi
                      semua warga.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {SITE_THEMES.map((theme) => {
                  const activeThemeId = rtProfile?.site_theme || DEFAULT_SITE_THEME;
                  const isActive = activeThemeId === theme.id;
                  const isBusy = savingThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      disabled={Boolean(savingThemeId)}
                      onClick={() => handleSelectSiteTheme(theme.id)}
                      className={`group flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                        isActive
                          ? 'border-emerald-600 bg-emerald-50/70 shadow-sm ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-slate-50/50 hover:border-emerald-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <p className="text-sm font-extrabold text-slate-900">{theme.name}</p>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                            <Check className="h-3 w-3" />
                            Aktif
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{theme.tagline}</p>

                      {/* 6 Real Swatch Pills */}
                      <div className="mt-3 flex w-full items-center gap-1.5">
                        {theme.swatches.map((hex) => (
                          <span
                            key={hex}
                            title={hex}
                            className="h-6 flex-1 rounded-lg border border-black/10 shadow-2xs"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {isBusy && (
                        <p className="mt-2 text-[10.5px] font-bold text-emerald-700">
                          Menerapkan tema...
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Private Payment Channels Card (Bank Account & Official QRIS — Verified RT 003 Residents ONLY) */}
          {(perms.canEditBankInfo || perms.canEditRtProfile) && (
            <form
              onSubmit={handleSavePaymentChannel}
              className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-900 px-6 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                    <QrCode className="h-4 w-4 text-emerald-200" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold">
                      Pengaturan Rekening Kas &amp; QRIS Resmi RT 003
                    </h2>
                    <p className="text-[11px] text-emerald-100/90">
                      Tampil khusus di Portal Warga → Iuran IPL Saya bagi warga RT 003 yang sudah
                      login &amp; terverifikasi (tidak terbuka ke publik).
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-50 ring-1 ring-white/25">
                  <Lock className="h-2.5 w-2.5 text-emerald-200" />
                  Privat Warga RT 003
                </span>
              </div>

              <div className="grid gap-6 p-6 lg:grid-cols-12">
                {/* Left: Bank Transfer Fields */}
                <div className="space-y-3.5 lg:col-span-7">
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                        <Building2 className="h-3.5 w-3.5 text-emerald-600" />
                        Nama Bank
                      </label>
                      <input
                        type="text"
                        value={paymentForm.bank_name}
                        onChange={(e) =>
                          setPaymentForm({ ...paymentForm, bank_name: e.target.value })
                        }
                        placeholder="Contoh: Bank BCA / Bank Mandiri / BRI"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nomor Rekening Kas RT
                      </label>
                      <input
                        type="text"
                        value={paymentForm.account_number}
                        onChange={(e) =>
                          setPaymentForm({ ...paymentForm, account_number: e.target.value })
                        }
                        placeholder="Contoh: 1234567890"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm font-bold text-emerald-900 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Atas Nama Rekening
                      </label>
                      <input
                        type="text"
                        value={paymentForm.account_holder}
                        onChange={(e) =>
                          setPaymentForm({ ...paymentForm, account_holder: e.target.value })
                        }
                        placeholder="Contoh: Kas RT 003 RW 06 / Ayu Handayani"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Merchant / Label QRIS
                      </label>
                      <input
                        type="text"
                        value={paymentForm.qris_merchant_name}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            qris_merchant_name: e.target.value,
                          })
                        }
                        placeholder="Kas RT 003 / RW 06 Taman Cipondoh Permai"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Petunjuk / Catatan Mekanisme Pembayaran
                    </label>
                    <textarea
                      rows={3}
                      value={paymentForm.payment_instructions}
                      onChange={(e) =>
                        setPaymentForm({
                          ...paymentForm,
                          payment_instructions: e.target.value,
                        })
                      }
                      placeholder="Contoh: Jatuh tempo tgl 25 setiap bulan. Mohon cantumkan nomor blok pada berita transfer & unggah bukti transfer di Portal Warga."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {savingPayment
                      ? 'Menyimpan...'
                      : 'Simpan Rekening & Petunjuk Pembayaran'}
                  </button>
                </div>

                {/* Right: Private QRIS Uploader & Preview */}
                <div className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 lg:col-span-5">
                  <div>
                    <p className="text-xs font-extrabold text-emerald-950">
                      Gambar QRIS Resmi RT 003
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Unggah gambar kode QRIS resmi (JPG/PNG/WebP maks. 2 MB). Warga terverifikasi
                      bisa langsung scan atau simpan ke galeri HP.
                    </p>

                    <div className="mt-3 flex min-h-[180px] items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-white p-3">
                      {qrisPreviewUrl ? (
                        <img
                          src={qrisPreviewUrl}
                          alt="Pratinjau QRIS Resmi RT 003"
                          className="max-h-52 w-auto rounded-lg object-contain"
                        />
                      ) : (
                        <div className="text-center text-slate-400">
                          <QrCode className="mx-auto h-10 w-10 text-slate-300" />
                          <p className="mt-1.5 text-xs font-semibold">
                            Belum ada gambar QRIS diunggah
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {uploadingQris
                          ? 'Mengunggah...'
                          : qrisPreviewUrl
                          ? 'Ganti Gambar QRIS'
                          : 'Unggah Gambar QRIS'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadQrisFile(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {paymentForm.qris_image_path && (
                      <button
                        type="button"
                        onClick={handleRemoveQrisFile}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              </div>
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
        <IplBillsManager
          user={user}
          perms={perms}
          households={households}
          bills={bills}
          onReloadAll={async () => {
            await Promise.all([loadAdminData(), onRefreshPublic?.()]);
          }}
          onNotify={onNotify}
        />
      )}

      {/* SUBTAB 6: SEKRETARIAT — PERMOHONAN SURAT, BUKU AGENDA, CETAK PDF, KINERJA & LAPORAN */}
      {subTab === 'layanan' && (perms.canManageLetters || perms.canManageActivityReports) && (
        <SecretariatManager
          user={user}
          profile={profile}
          perms={perms}
          rtProfile={rtProfile}
          officials={officials}
          households={households}
          bills={bills}
          letters={letters}
          reports={reports}
          onReloadAdmin={loadAdminData}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
