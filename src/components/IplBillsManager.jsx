import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Trash2,
  Plus,
  Search,
  Eye,
  MessageCircle,
  Wallet,
  Clock,
  AlertTriangle,
  Percent,
  X,
  CalendarRange,
  FileImage,
  ExternalLink,
  QrCode,
  Upload,
  Building2,
  Lock,
  Receipt,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  IPL_STATUS_META,
  formatDate,
  formatPeriodMonth,
  formatRupiah,
  formatWhatsAppLink,
  getCurrentPeriodWib,
} from '../utils/format';
import { IPL_PAYER_LABELS } from '../utils/residents';
import {
  getSignedQrisImageUrl,
  openIplPaymentProof,
  removeOfficialQrisImage,
  uploadOfficialQrisImage,
} from '../utils/payment';
import { useModalBehavior } from '../utils/useModalBehavior';
import ConfirmDialog from './ConfirmDialog';

function addMonthsToPeriod(periodStr, offsetMonths) {
  const [y, m] = periodStr.split('-').map(Number);
  const d = new Date(y, m - 1 + offsetMonths, 1);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yy}-${mm}`;
}

export default function IplBillsManager({
  user,
  perms,
  households,
  bills,
  onReloadAll,
  onNotify,
}) {
  const [innerTab, setInnerTab] = useState('tagihan');
  const [bulkPeriod, setBulkPeriod] = useState(getCurrentPeriodWib);
  const [search, setSearch] = useState('');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Private Payment Channel Config (Bank Account & Official QRIS — verified RT 003 only)
  const canManagePaymentChannel = Boolean(perms.canEditBankInfo || perms.canEditRtProfile);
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

  const loadPaymentChannel = useCallback(async () => {
    if (!canManagePaymentChannel) return;
    try {
      const { data } = await supabase
        .from('rt_payment_channels')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (data) {
        setPaymentForm({
          bank_name: data.bank_name || '',
          account_number: data.account_number || '',
          account_holder: data.account_holder || '',
          qris_image_path: data.qris_image_path || null,
          qris_merchant_name:
            data.qris_merchant_name || 'Kas RT 003 / RW 06 Taman Cipondoh Permai',
          payment_instructions: data.payment_instructions || '',
        });
        if (data.qris_image_path) {
          getSignedQrisImageUrl(data.qris_image_path)
            .then((u) => setQrisPreviewUrl(u))
            .catch(() => setQrisPreviewUrl(null));
        } else {
          setQrisPreviewUrl(null);
        }
      }
    } catch {
      // ignore initial load error
    }
  }, [canManagePaymentChannel]);

  useEffect(() => {
    loadPaymentChannel();
  }, [loadPaymentChannel]);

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
      await loadPaymentChannel();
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

  const handleRemoveQrisFile = () => {
    if (!paymentForm.qris_image_path) return;
    setConfirmModal({
      title: 'Hapus Gambar QRIS Resmi?',
      message:
        'Gambar QRIS akan dilepas dari tampilan Portal Warga → Iuran IPL Saya hingga Anda mengunggah gambar QRIS baru.',
      confirmLabel: 'Ya, Hapus QRIS',
      action: async () => {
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
      },
    });
  };

  // Edit Bill Modal
  const [editingBill, setEditingBill] = useState(null);
  const [editForm, setEditForm] = useState({
    amount: '',
    due_date: '',
    status: 'belum_bayar',
    payment_method: 'Transfer Bank',
    payment_reference: '',
    admin_notes: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Single / Rapel Bill Modal
  const [rapelOpen, setRapelOpen] = useState(false);
  const [rapelForm, setRapelForm] = useState({
    household_id: '',
    start_period: getCurrentPeriodWib(),
    months_count: 1,
    amount_per_month: '',
    initial_status: 'belum_bayar',
    payment_method: 'Transfer Bank',
    payment_reference: '',
    admin_notes: '',
  });
  const [savingRapel, setSavingRapel] = useState(false);

  useModalBehavior(Boolean(editingBill), () => setEditingBill(null));
  useModalBehavior(rapelOpen, () => setRapelOpen(false));

  const houseById = useMemo(
    () => new Map((households || []).map((h) => [h.id, h])),
    [households]
  );

  const periods = useMemo(() => {
    return Array.from(new Set((bills || []).map((b) => b.period_month))).sort((a, b) =>
      a < b ? 1 : -1
    );
  }, [bills]);

  // Period-filtered bills for KPI summary
  const periodScopedBills = useMemo(() => {
    return (bills || []).filter((b) =>
      periodFilter === 'all' ? true : b.period_month === periodFilter
    );
  }, [bills, periodFilter]);

  const kpi = useMemo(() => {
    let paidAmount = 0;
    let paidCount = 0;
    let pendingAmount = 0;
    let pendingCount = 0;
    let unpaidAmount = 0;
    let unpaidCount = 0;
    let totalAmount = 0;

    for (const b of periodScopedBills) {
      const amt = Number(b.amount || 0);
      totalAmount += amt;
      if (b.status === 'lunas') {
        paidAmount += amt;
        paidCount += 1;
      } else if (b.status === 'menunggu_verifikasi') {
        pendingAmount += amt;
        pendingCount += 1;
      } else {
        unpaidAmount += amt;
        unpaidCount += 1;
      }
    }

    const totalCount = periodScopedBills.length;
    const rate = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

    return {
      paidAmount,
      paidCount,
      pendingAmount,
      pendingCount,
      unpaidAmount,
      unpaidCount,
      totalCount,
      totalAmount,
      rate,
    };
  }, [periodScopedBills]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodScopedBills.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (b.households?.house_code || '').toLowerCase().includes(q) ||
        (b.households?.head_of_family || '').toLowerCase().includes(q) ||
        (b.payment_reference || '').toLowerCase().includes(q) ||
        (b.admin_notes || '').toLowerCase().includes(q)
      );
    });
  }, [periodScopedBills, statusFilter, search]);

  // Bulk Generate Monthly Bills
  const handleGenerateBulkBills = async () => {
    if (!bulkPeriod || households.length === 0) {
      onNotify?.('Tambahkan unit rumah terlebih dahulu sebelum membuat tagihan.', 'error');
      return;
    }
    try {
      const dueDate = `${bulkPeriod}-25`;
      const rows = households.map((h) => ({
        household_id: h.id,
        period_month: bulkPeriod,
        amount: h.monthly_ipl_tariff || 100000,
        due_date: dueDate,
        status: 'belum_bayar',
      }));
      const { error } = await supabase
        .from('ipl_bills')
        .upsert(rows, { onConflict: 'household_id,period_month', ignoreDuplicates: true });
      if (error) throw error;
      onNotify?.(
        `Tagihan IPL periode ${formatPeriodMonth(bulkPeriod)} berhasil diterbitkan untuk ${rows.length} unit rumah.`,
        'success'
      );
      await onReloadAll?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menerbitkan tagihan massal.', 'error');
    }
  };

  // Single or Rapel-in-advance Bill Creation
  const openRapelModal = () => {
    const firstHouse = households[0] || null;
    setRapelForm({
      household_id: firstHouse?.id || '',
      start_period: getCurrentPeriodWib(),
      months_count: 1,
      amount_per_month: firstHouse ? String(firstHouse.monthly_ipl_tariff || 100000) : '100000',
      initial_status: 'belum_bayar',
      payment_method: 'Transfer Bank',
      payment_reference: '',
      admin_notes: '',
    });
    setRapelOpen(true);
  };

  const handleSaveRapel = async (e) => {
    e.preventDefault();
    setSavingRapel(true);
    try {
      if (!rapelForm.household_id) throw new Error('Pilih unit rumah terlebih dahulu.');
      const amt = Number(rapelForm.amount_per_month);
      if (!amt || amt <= 0) throw new Error('Nominal per bulan harus lebih dari Rp 0.');
      const count = Math.max(1, Math.min(12, Number(rapelForm.months_count) || 1));

      const isLunas = rapelForm.initial_status === 'lunas';
      const nowIso = new Date().toISOString();
      const rows = [];

      for (let i = 0; i < count; i += 1) {
        const period = addMonthsToPeriod(rapelForm.start_period, i);
        rows.push({
          household_id: rapelForm.household_id,
          period_month: period,
          amount: amt,
          due_date: `${period}-25`,
          status: rapelForm.initial_status,
          payment_method: isLunas ? rapelForm.payment_method : null,
          payment_reference:
            rapelForm.payment_reference.trim() ||
            (count > 1 && isLunas ? `Rapel ${count} bulan di muka` : null),
          paid_at: isLunas ? nowIso : null,
          verified_by: isLunas ? user.id : null,
          admin_notes: rapelForm.admin_notes.trim() || null,
        });
      }

      const { error } = await supabase
        .from('ipl_bills')
        .upsert(rows, { onConflict: 'household_id,period_month' });
      if (error) throw error;

      const house = houseById.get(rapelForm.household_id);
      onNotify?.(
        count > 1
          ? `Tagihan rapel ${count} bulan untuk ${house?.house_code || 'rumah'} berhasil disimpan${
              isLunas ? ' & otomatis masuk Buku Kas RT' : ''
            }.`
          : `Tagihan satuan untuk ${house?.house_code || 'rumah'} berhasil disimpan.`,
        'success'
      );
      setRapelOpen(false);
      await onReloadAll?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuat tagihan satuan/rapel.', 'error');
    } finally {
      setSavingRapel(false);
    }
  };

  // Quick Status Actions
  const handleQuickStatus = async (billId, newStatus, paymentMethod = null) => {
    try {
      const payload = {
        status: newStatus,
        verified_by: newStatus === 'lunas' ? user.id : null,
      };
      if (newStatus === 'lunas') {
        payload.paid_at = new Date().toISOString();
        if (paymentMethod) payload.payment_method = paymentMethod;
      }
      const { error } = await supabase.from('ipl_bills').update(payload).eq('id', billId);
      if (error) throw error;
      onNotify?.(
        newStatus === 'lunas'
          ? 'Tagihan diverifikasi Lunas & otomatis tercatat di Buku Kas RT (Iuran Warga).'
          : `Status tagihan diperbarui menjadi "${IPL_STATUS_META[newStatus]?.label}".`,
        'success'
      );
      await onReloadAll?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal memperbarui status tagihan.', 'error');
    }
  };

  // Edit Bill Modal Handlers
  const openEditModal = (bill) => {
    setEditingBill(bill);
    setEditForm({
      amount: String(bill.amount || ''),
      due_date: bill.due_date || `${bill.period_month}-25`,
      status: bill.status || 'belum_bayar',
      payment_method: bill.payment_method || 'Transfer Bank',
      payment_reference: bill.payment_reference || '',
      admin_notes: bill.admin_notes || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingBill) return;
    setSavingEdit(true);
    try {
      const amt = Number(editForm.amount);
      if (!amt || amt <= 0) throw new Error('Nominal tagihan harus lebih dari Rp 0.');

      const isLunas = editForm.status === 'lunas';
      const payload = {
        amount: amt,
        due_date: editForm.due_date,
        status: editForm.status,
        payment_method:
          isLunas || editForm.status === 'menunggu_verifikasi'
            ? editForm.payment_method
            : null,
        payment_reference: editForm.payment_reference.trim() || null,
        admin_notes: editForm.admin_notes.trim() || null,
        verified_by: isLunas ? user.id : null,
        paid_at: isLunas ? editingBill.paid_at || new Date().toISOString() : null,
      };

      const { error } = await supabase
        .from('ipl_bills')
        .update(payload)
        .eq('id', editingBill.id);
      if (error) throw error;

      onNotify?.(
        editingBill.status === 'lunas' && !isLunas
          ? 'Status Lunas dibatalkan — entri Iuran Warga terkait di Buku Kas RT otomatis dihapus.'
          : isLunas
          ? 'Tagihan diperbarui & otomatis tersinkron ke Buku Kas RT.'
          : 'Data tagihan IPL berhasil diperbarui.',
        'success'
      );
      setEditingBill(null);
      await onReloadAll?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan perubahan tagihan.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete Bill
  const handleDeleteBill = (bill) => {
    const houseLabel = bill.households?.house_code || 'unit ini';
    const periodLabel = formatPeriodMonth(bill.period_month);
    setConfirmModal({
      title: `Hapus Tagihan IPL ${houseLabel}?`,
      message: `Tagihan periode ${periodLabel} sebesar ${formatRupiah(bill.amount)} akan dihapus secara permanen.`,
      warningText:
        bill.status === 'lunas'
          ? 'Tagihan ini berstatus LUNAS. Menghapusnya juga akan otomatis menghapus pemasukan Iuran Warga terkait di Buku Kas RT!'
          : null,
      confirmLabel: 'Ya, Hapus Tagihan',
      action: async () => {
        const { error } = await supabase.from('ipl_bills').delete().eq('id', bill.id);
        if (error) throw error;
        onNotify?.(
          bill.status === 'lunas'
            ? `Tagihan ${houseLabel} (${periodLabel}) dihapus & Buku Kas RT otomatis disesuaikan.`
            : `Tagihan ${houseLabel} (${periodLabel}) berhasil dihapus.`,
          'success'
        );
        await onReloadAll?.();
      },
    });
  };

  // Build WhatsApp Reminder URL (automatically picks Owner phone if ipl_payer === 'pemilik')
  const buildWhatsAppReminderUrl = (bill) => {
    const h = houseById.get(bill.household_id);
    const linkedOwner = h?.owner_household_id ? houseById.get(h.owner_household_id) : null;
    const isOwnerPayer = h?.ipl_payer === 'pemilik';
    const targetPhone = isOwnerPayer
      ? linkedOwner?.phone || h?.owner_phone || h?.phone
      : h?.phone || linkedOwner?.phone || h?.owner_phone;

    const baseWa = formatWhatsAppLink(targetPhone);
    if (!baseWa) return null;

    const recipientName = isOwnerPayer
      ? linkedOwner?.head_of_family || h?.owner_name || h?.head_of_family
      : h?.head_of_family || 'Bapak/Ibu';

    const message =
      `Assalamu'alaikum / Selamat pagi Bapak/Ibu ${recipientName} (${
        h?.house_code || ''
      }),\n\n` +
      `Mengingatkan dengan hormat terkait Iuran Pengelolaan Lingkungan (IPL) RT 003 / RW 06 untuk periode *${formatPeriodMonth(
        bill.period_month
      )}* sebesar *${formatRupiah(bill.amount)}* (jatuh tempo ${formatDate(
        bill.due_date
      )}).\n\n` +
      `Pembayaran dapat dilakukan melalui transfer rekening resmi RT / QRIS lalu dikonfirmasi di Portal Warga RT 003. Terima kasih atas kerja samanya.\n\n` +
      `Hormat kami,\nBendahara RT 003 / RW 06`;

    return `${baseWa}?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-5">
      {/* Sub-tab Pill Navigation: Tagihan IPL | Rekening Kas & QRIS */}
      {canManagePaymentChannel && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setInnerTab('tagihan')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                innerTab === 'tagihan'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Daftar &amp; Verifikasi Tagihan IPL ({bills.length})
            </button>
            <button
              type="button"
              onClick={() => setInnerTab('rekening')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                innerTab === 'rekening'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              Rekening Kas &amp; QRIS Resmi
              {paymentForm.account_number && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                    innerTab === 'rekening'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  Aktif
                </span>
              )}
            </button>
          </div>
          <span className="hidden px-2 text-[11px] font-medium text-slate-400 sm:inline">
            Rekening &amp; QRIS tampil privat di Portal Warga → Iuran IPL Saya
          </span>
        </div>
      )}

      {/* SUBTAB B: PENGATURAN REKENING KAS & QRIS RESMI */}
      {innerTab === 'rekening' && canManagePaymentChannel && (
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
                    placeholder="Contoh: Bank BJB / Bank BCA / Mandiri"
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
                    placeholder="Contoh: 0157337327100"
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
                    placeholder="Contoh: Danial Rizqy Fadilah / Kas RT 003"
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
                    placeholder="RT 003 / RW 06 Cipondoh Permai"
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
                  placeholder="Contoh: Jatuh tempo tgl 25 setiap bulan. Warga diperkenankan membayar rapel di muka & melampirkan bukti transfer di Portal Warga."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingPayment}
                className="rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:from-emerald-800 hover:to-teal-800 disabled:opacity-60"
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
                <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-3 py-2 text-xs font-bold text-white hover:opacity-95">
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

      {/* SUBTAB A: KPI & DAFTAR TAGIHAN IPL */}
      {innerTab === 'tagihan' && (
      <>
      {/* KPI Collectibility Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-[11px] font-bold uppercase">Sudah Lunas</span>
            <Wallet className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-emerald-950 sm:text-xl">
            {formatRupiah(kpi.paidAmount)}
          </p>
          <p className="text-[11px] font-semibold text-emerald-700">
            {kpi.paidCount} dari {kpi.totalCount} tagihan
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-sky-700">
            <span className="text-[11px] font-bold uppercase">Menunggu Cek</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-sky-950 sm:text-xl">
            {formatRupiah(kpi.pendingAmount)}
          </p>
          <p className="text-[11px] font-semibold text-sky-700">
            {kpi.pendingCount} konfirmasi warga
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-[11px] font-bold uppercase">Belum Bayar / Tunggakan</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-lg font-extrabold text-rose-950 sm:text-xl">
            {formatRupiah(kpi.unpaidAmount)}
          </p>
          <p className="text-[11px] font-semibold text-rose-700">
            {kpi.unpaidCount} tagihan belum lunas
          </p>
        </div>

        <div className="rounded-2xl border border-teal-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-teal-700">
            <span className="text-[11px] font-bold uppercase">Kolektibilitas</span>
            <Percent className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{kpi.rate}%</p>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all"
              style={{ width: `${kpi.rate}%` }}
            />
          </div>
        </div>
      </div>

      {/* Action Strip for Bendahara / Ketua RT / Admin Sistem */}
      {perms.canManageIplBills ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 lg:col-span-8">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Terbitkan Tagihan IPL Bulanan (Massal)
              </h2>
              <p className="text-xs text-slate-600">
                Otomatis jatuh tempo tanggal 25 untuk seluruh <strong>{households.length}</strong>{' '}
                unit rumah sesuai tarif masing-masing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={bulkPeriod}
                onChange={(e) => setBulkPeriod(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              />
              <button
                type="button"
                onClick={handleGenerateBulkBills}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
              >
                Terbitkan Massal
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 lg:col-span-4">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Satuan / Rapel di Muka</h2>
              <p className="text-[11px] text-slate-600">
                Catat 1 rumah atau rapel 2–12 bulan (ART Pasal 4).
              </p>
            </div>
            <button
              type="button"
              onClick={openRapelModal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:from-emerald-700 hover:to-teal-800"
            >
              <Plus className="h-4 w-4" />
              Tambah / Rapel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
          <Eye className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-extrabold">Mode Pemantauan (Sekretaris RT)</p>
            <p className="mt-0.5">
              Sekretaris dapat memantau status tunggakan warga untuk syarat pelayanan surat
              pengantar (ART Pasal 5). Penerbitan, pengeditan, penghapusan, dan verifikasi
              lunas IPL merupakan kewenangan <strong>Bendahara RT</strong> dan{' '}
              <strong>Ketua RT</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Bills Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Daftar Tagihan & Status IPL Per Rumah ({filteredBills.length})
            </h2>
            <p className="text-xs text-slate-500">
              Edit atau batalkan status lunas kapan saja — Buku Kas RT otomatis tersinkronisasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari blok, nama, referensi..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">Semua Periode</option>
              {periods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriodMonth(p)}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">Semua Status</option>
              <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
              <option value="belum_bayar">Belum Bayar</option>
              <option value="tunggakan">Tunggakan</option>
              <option value="lunas">Lunas</option>
            </select>
          </div>
        </div>

        {/* Mobile Card View (< md) — Zero horizontal scrolling */}
        <div className="mt-4 space-y-3 md:hidden">
          {filteredBills.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
              Belum ada tagihan IPL yang cocok dengan filter ini.
            </p>
          ) : (
            filteredBills.map((b) => {
              const meta = IPL_STATUS_META[b.status] || IPL_STATUS_META.belum_bayar;
              const house = houseById.get(b.household_id);
              const waUrl = b.status !== 'lunas' ? buildWhatsAppReminderUrl(b) : null;

              return (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-xs shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900">
                        {b.households?.house_code || house?.house_code || '-'}
                      </p>
                      <p className="truncate text-slate-600">
                        {b.households?.head_of_family || house?.head_of_family}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                    <div>
                      <p className="font-bold text-slate-800">
                        {formatPeriodMonth(b.period_month)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        JT: {formatDate(b.due_date)}
                      </p>
                    </div>
                    <p className="text-base font-extrabold text-emerald-800">
                      {formatRupiah(b.amount)}
                    </p>
                  </div>

                  {(b.payment_method || b.payment_reference || b.admin_notes || b.proof_path) && (
                    <div className="mt-2.5 text-[11px] text-slate-600">
                      {(b.payment_method || b.payment_reference) && (
                        <p className="font-medium text-slate-700">
                          {[b.payment_method, b.payment_reference].filter(Boolean).join(': ')}
                        </p>
                      )}
                      {b.admin_notes && (
                        <p className="italic text-slate-500">Catatan: {b.admin_notes}</p>
                      )}
                      {b.proof_path && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await openIplPaymentProof(b.proof_path);
                            } catch (err) {
                              onNotify?.(
                                err.message || 'Gagal membuka bukti transfer warga.',
                                'error'
                              );
                            }
                          }}
                          className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100"
                        >
                          <FileImage className="h-3.5 w-3.5" />
                          Lihat Bukti Transfer
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {perms.canManageIplBills && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-3">
                      {b.status !== 'lunas' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickStatus(
                                b.id,
                                'lunas',
                                b.payment_method || 'Transfer Bank / QRIS'
                              )
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-2 font-bold text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Lunas Bank
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(b.id, 'lunas', 'Tunai')}
                            className="flex-1 rounded-xl bg-amber-100 px-2.5 py-2 font-bold text-amber-900"
                          >
                            Lunas Tunai
                          </button>
                        </>
                      )}
                      {b.status === 'belum_bayar' && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(b.id, 'tunggakan')}
                          className="rounded-xl bg-rose-100 px-2.5 py-2 font-bold text-rose-700"
                        >
                          Tunggakan
                        </button>
                      )}
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700"
                          title="Kirim Pengingat WA"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(b)}
                        className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600"
                        title="Edit Tagihan"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBill(b)}
                        className="rounded-xl border border-slate-200 bg-white p-2 text-rose-500"
                        title="Hapus Tagihan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop & Tablet Table View (>= md) */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <th className="px-3 py-2.5">Unit / KK</th>
                <th className="px-3 py-2.5">Periode</th>
                <th className="px-3 py-2.5">Nominal</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Metode / Bukti / Catatan</th>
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
                    className="py-8 text-center text-slate-400"
                  >
                    Belum ada tagihan IPL yang cocok dengan filter ini.
                  </td>
                </tr>
              ) : (
                filteredBills.map((b) => {
                  const meta = IPL_STATUS_META[b.status] || IPL_STATUS_META.belum_bayar;
                  const house = houseById.get(b.household_id);
                  const waUrl =
                    b.status !== 'lunas' ? buildWhatsAppReminderUrl(b) : null;

                  return (
                    <tr key={b.id} className="hover:bg-emerald-50/30">
                      <td className="px-3 py-3">
                        <p className="font-bold text-slate-900">
                          {b.households?.house_code || house?.house_code || '-'}
                        </p>
                        <p className="text-slate-500">
                          {b.households?.head_of_family || house?.head_of_family}
                          {house?.ipl_payer === 'pemilik' && (
                            <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              IPL: {IPL_PAYER_LABELS.pemilik}
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <p className="font-bold text-slate-800">
                          {formatPeriodMonth(b.period_month)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          JT: {formatDate(b.due_date)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-extrabold text-slate-900">
                        {formatRupiah(b.amount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {b.payment_method || b.payment_reference ? (
                          <p className="font-medium text-slate-700">
                            {[b.payment_method, b.payment_reference].filter(Boolean).join(': ')}
                          </p>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                        {b.admin_notes && (
                          <p className="mt-0.5 text-[11px] italic text-slate-500">
                            Catatan: {b.admin_notes}
                          </p>
                        )}
                        {b.proof_path && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await openIplPaymentProof(b.proof_path);
                              } catch (err) {
                                onNotify?.(
                                  err.message || 'Gagal membuka bukti transfer warga.',
                                  'error'
                                );
                              }
                            }}
                            className="mt-1 inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10.5px] font-bold text-sky-800 hover:bg-sky-100"
                          >
                            <FileImage className="h-3 w-3" />
                            Lihat Bukti Bayar
                            <ExternalLink className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </td>
                      {perms.canManageIplBills && (
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1">
                            {b.status !== 'lunas' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickStatus(
                                      b.id,
                                      'lunas',
                                      b.payment_method || 'Transfer Bank / QRIS'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 font-bold text-white hover:bg-emerald-700"
                                  title="Verifikasi Lunas via Rekening Bank / QRIS"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Bank
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickStatus(b.id, 'lunas', 'Tunai')}
                                  className="rounded-lg bg-amber-100 px-2 py-1 font-bold text-amber-900 hover:bg-amber-200"
                                  title="Verifikasi Lunas via Kas Tunai"
                                >
                                  Tunai
                                </button>
                              </>
                            )}
                            {b.status === 'belum_bayar' && (
                              <button
                                type="button"
                                onClick={() => handleQuickStatus(b.id, 'tunggakan')}
                                className="rounded-lg bg-rose-100 px-2 py-1 font-bold text-rose-700 hover:bg-rose-200"
                                title="Tandai sebagai Tunggakan"
                              >
                                Tunggakan
                              </button>
                            )}
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                                title="Kirim Pengingat IPL via WhatsApp"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(b)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                              title="Edit / Batalkan Lunas Tagihan"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBill(b)}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus Tagihan"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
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
      </div>
      </>
      )}

      {/* ===================================================================
          MODAL: EDIT TAGIHAN IPL (TERMASUK BATALKAN LUNAS & UBAH METODE)
          =================================================================== */}
      {editingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-4 text-white">
              <div>
                <h3 className="text-base font-extrabold">Edit Tagihan IPL</h3>
                <p className="text-xs text-emerald-100">
                  {editingBill.households?.house_code} •{' '}
                  {formatPeriodMonth(editingBill.period_month)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBill(null)}
                className="rounded-lg p-1 text-emerald-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 p-6 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Nominal Tagihan (Rp) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={editForm.amount}
                    onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Jatuh Tempo *</label>
                  <input
                    type="date"
                    required
                    value={editForm.due_date}
                    onChange={(e) => setEditForm({ ...editForm, due_date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Status Tagihan *</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                  >
                    <option value="belum_bayar">Belum Bayar</option>
                    <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
                    <option value="lunas">Lunas</option>
                    <option value="tunggakan">Tunggakan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Metode Bayar (Akun Kas)
                  </label>
                  <select
                    value={editForm.payment_method}
                    onChange={(e) =>
                      setEditForm({ ...editForm, payment_method: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Transfer Bank">Transfer Bank (Rekening Bank)</option>
                    <option value="QRIS RT 003">QRIS RT 003 (Rekening Bank)</option>
                    <option value="Tunai">Tunai (Kas Tunai)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Referensi / Bukti Pembayaran
                </label>
                <input
                  type="text"
                  value={editForm.payment_reference}
                  onChange={(e) =>
                    setEditForm({ ...editForm, payment_reference: e.target.value })
                  }
                  placeholder="Contoh: Transfer BCA tgl 20/12 atau Tunai ke Bendahara"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Catatan Bendahara</label>
                <textarea
                  rows={2}
                  value={editForm.admin_notes}
                  onChange={(e) => setEditForm({ ...editForm, admin_notes: e.target.value })}
                  placeholder="Catatan tambahan (opsional)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] text-emerald-900">
                <strong>Sinkronisasi Otomatis:</strong> Mengubah status ke/dari{' '}
                <strong>Lunas</strong>, mengubah nominal, atau mengganti metode{' '}
                <strong>Bank ↔ Tunai</strong> akan otomatis menyesuaikan catatan{' '}
                <em>Iuran Warga</em> di Buku Kas RT.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBill(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: TAMBAH TAGIHAN SATUAN / RAPEL DI MUKA (1–12 BULAN)
          =================================================================== */}
      {rapelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-gradient-to-r from-teal-700 to-emerald-700 px-6 py-4 text-white">
              <div className="flex items-center gap-2">
                <CalendarRange className="h-5 w-5 text-emerald-200" />
                <div>
                  <h3 className="text-base font-extrabold">
                    Tagihan Satuan / Pembayaran Rapel di Muka
                  </h3>
                  <p className="text-xs text-emerald-100">
                    Sesuai ART Pasal 4 ayat 2 (1 s.d. 12 bulan sekaligus)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRapelOpen(false)}
                className="rounded-lg p-1 text-emerald-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRapel} className="space-y-4 p-6 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Unit Rumah *</label>
                <select
                  required
                  value={rapelForm.household_id}
                  onChange={(e) => {
                    const hid = e.target.value;
                    const h = houseById.get(hid);
                    setRapelForm({
                      ...rapelForm,
                      household_id: hid,
                      amount_per_month: h ? String(h.monthly_ipl_tariff || 100000) : '100000',
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">-- Pilih Unit Rumah --</option>
                  {households.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.house_code} — {h.head_of_family} ({formatRupiah(h.monthly_ipl_tariff)}
                      /bln)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Bulan Mulai *</label>
                  <input
                    type="month"
                    required
                    value={rapelForm.start_period}
                    onChange={(e) =>
                      setRapelForm({ ...rapelForm, start_period: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Jumlah Bulan *</label>
                  <select
                    value={rapelForm.months_count}
                    onChange={(e) =>
                      setRapelForm({ ...rapelForm, months_count: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm font-bold"
                  >
                    {[1, 2, 3, 4, 5, 6, 9, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} Bulan
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nominal / Bln *</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={rapelForm.amount_per_month}
                    onChange={(e) =>
                      setRapelForm({ ...rapelForm, amount_per_month: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
                Total {rapelForm.months_count} Bulan:{' '}
                {formatRupiah(
                  (Number(rapelForm.amount_per_month) || 0) * (Number(rapelForm.months_count) || 1)
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Status Awal</label>
                  <select
                    value={rapelForm.initial_status}
                    onChange={(e) =>
                      setRapelForm({ ...rapelForm, initial_status: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                  >
                    <option value="belum_bayar">Belum Bayar</option>
                    <option value="lunas">Langsung Lunas (Masuk Kas)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Metode Bayar</label>
                  <select
                    disabled={rapelForm.initial_status !== 'lunas'}
                    value={rapelForm.payment_method}
                    onChange={(e) =>
                      setRapelForm({ ...rapelForm, payment_method: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="QRIS RT 003">QRIS RT 003</option>
                    <option value="Tunai">Tunai (Kas Tunai)</option>
                  </select>
                </div>
              </div>

              <input
                type="text"
                value={rapelForm.payment_reference}
                onChange={(e) =>
                  setRapelForm({ ...rapelForm, payment_reference: e.target.value })
                }
                placeholder="Referensi / keterangan bukti bayar (opsional)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRapelOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingRapel}
                  className="rounded-xl bg-teal-700 px-5 py-2 font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingRapel ? 'Menyimpan...' : 'Simpan Tagihan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmModal)}
        title={confirmModal?.title}
        message={confirmModal?.message}
        warningText={confirmModal?.warningText}
        confirmLabel={confirmModal?.confirmLabel || 'Ya, Hapus'}
        loading={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmModal(null);
        }}
        onConfirm={async () => {
          if (!confirmModal?.action) return;
          setConfirmBusy(true);
          try {
            await confirmModal.action();
            setConfirmModal(null);
          } catch (err) {
            onNotify?.(err.message || 'Gagal memproses tindakan.', 'error');
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
