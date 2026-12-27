import { useCallback, useEffect, useState } from 'react';
import {
  Lock,
  Home,
  Users,
  Wallet,
  FileText,
  MessageSquareWarning,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Send,
  Edit3,
  ShieldCheck,
  Clock,
  FileImage,
  Upload,
  ExternalLink,
  X,
  Briefcase,
  GraduationCap,
  Calendar,
  CreditCard,
  Heart,
  Droplets,
  Sparkles,
  Eye,
  EyeOff,
  Paperclip,
  ThumbsUp,
  RotateCcw,
  Copy,
  Check,
  QrCode,
  Download,
  ZoomIn,
  Building2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  IPL_STATUS_META,
  LETTER_STATUS_META,
  LETTER_TYPES,
  OCCUPANCY_LABELS,
  REPORT_STATUS_META,
  REPORT_TYPE_LABELS,
  defaultTariffForOccupancy,
  formatDate,
  formatDateTime,
  formatPeriodMonth,
  formatRupiah,
} from '../utils/format';
import {
  BLOOD_TYPES,
  CITIZENSHIPS,
  EDUCATIONS,
  FAMILY_RELATIONS,
  IPL_PAYER_LABELS,
  MARITAL_STATUSES,
  RELIGIONS,
  calculateMemberAge,
  isEligibleForActivation,
  maskNik,
  openKkDocument,
  uploadKkDocument,
} from '../utils/residents';
import { getPermissions } from '../utils/roles';
import {
  MARITAL_CERT_VARIANTS,
  REPORT_CATEGORY_CONFIG,
  deleteLetterAttachments,
  deleteReportAttachments,
  getLetterAttachmentGuide,
  isBelumMenikahRequestType,
  openLetterAttachment,
  openReportAttachment,
  uploadLetterAttachment,
  uploadReportAttachment,
} from '../utils/secretariat';
import {
  downloadQrisImage,
  getSignedQrisImageUrl,
  openIplPaymentProof,
  uploadIplPaymentProof,
} from '../utils/payment';
import LetterLivePreview from './LetterLivePreview';

export default function CitizenPortal({
  user,
  profile,
  rtProfile,
  officials,
  onOpenAuth,
  onRefreshProfile,
  onRefreshPublic,
  onNotify,
}) {
  const perms = getPermissions(profile?.role);
  const [subTab, setSubTab] = useState('keluarga');
  const [loading, setLoading] = useState(false);
  const [uploadingKk, setUploadingKk] = useState(false);

  const [household, setHousehold] = useState(null);
  const [ownedRentals, setOwnedRentals] = useState([]);
  const [members, setMembers] = useState([]);
  const [bills, setBills] = useState([]);
  const [rentalBills, setRentalBills] = useState([]);
  const [letters, setLetters] = useState([]);
  const [reports, setReports] = useState([]);

  // Forms
  const [editingHouse, setEditingHouse] = useState(false);
  const [houseForm, setHouseForm] = useState({
    street_name: 'Jl. Gitar',
    block_number: '',
    kk_number: '',
    head_of_family: '',
    occupancy_status: 'tetap',
    family_member_count: 1,
    phone: '',
    emergency_contact: '',
    notes: '',
  });

  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [memberForm, setMemberForm] = useState({
    full_name: '',
    nik: '',
    relation: 'Istri',
    gender: 'P',
    birth_place: '',
    birth_date: '',
    religion: 'Islam',
    education: 'SLTA/Sederajat',
    occupation: '',
    blood_type: 'Tidak Tahu',
    marital_status: 'Kawin',
    citizenship: 'WNI',
  });

  const [confirmingBill, setConfirmingBill] = useState(null);
  const [payForm, setPayForm] = useState({
    payment_method: 'Transfer Bank',
    payment_reference: '',
  });
  const [payProofFile, setPayProofFile] = useState(null);
  const [submittingPay, setSubmittingPay] = useState(false);

  // Private Payment Channel (Bank Account & Official QRIS — verified residents only)
  const [paymentChannel, setPaymentChannel] = useState(null);
  const [qrisSignedUrl, setQrisSignedUrl] = useState(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [qrisLightboxOpen, setQrisLightboxOpen] = useState(false);

  const [letterForm, setLetterForm] = useState({
    letter_type: LETTER_TYPES[0],
    member_id: '',
    applicant_name: '',
    nik: '',
    gender: 'Laki-Laki',
    birth_place: '',
    birth_date: '',
    religion: 'Islam',
    occupation: '',
    house_address: '',
    phone: '',
    purpose: '',
    death_date: '',
    death_time: '',
    death_place: '',
    death_suket_number: '',
    death_suket_date: '',
    death_cause: 'Sakit',
    marital_cert_variant: 'belum_menikah',
    spouse_name: '',
    spouse_event_date: '',
  });
  const [submittingLetter, setSubmittingLetter] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [pendingLetterFiles, setPendingLetterFiles] = useState([]);

  const [reportForm, setReportForm] = useState({
    report_type: 'tamu_menginap',
    subject: '',
    details: '',
    start_date: '',
    end_date: '',
  });
  const [pendingReportFiles, setPendingReportFiles] = useState([]);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [followUpReportId, setFollowUpReportId] = useState(null);
  const [followUpNote, setFollowUpNote] = useState('');
  const [savingFeedbackId, setSavingFeedbackId] = useState(null);

  const loadPrivateData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const canSeePaymentChannel = Boolean(profile?.is_verified || perms.isPengurus);
      const [houseRes, letterRes, reportRes, payChannelRes] = await Promise.all([
        profile?.household_id
          ? supabase
              .from('households')
              .select('*')
              .eq('id', profile.household_id)
              .maybeSingle()
          : supabase
              .from('households')
              .select('*')
              .eq('owner_user_id', user.id)
              .maybeSingle(),
        supabase
          .from('letter_requests')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('resident_reports')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        canSeePaymentChannel
          ? supabase.from('rt_payment_channels').select('*').eq('id', 1).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const h = houseRes.data || null;
      setHousehold(h);
      setLetters(letterRes.data || []);
      setReports(reportRes.data || []);

      const pc = payChannelRes?.data || null;
      setPaymentChannel(pc);
      if (pc?.qris_image_path) {
        getSignedQrisImageUrl(pc.qris_image_path)
          .then((u) => setQrisSignedUrl(u))
          .catch(() => setQrisSignedUrl(null));
      } else {
        setQrisSignedUrl(null);
      }

      if (h) {
        setHouseForm({
          street_name: h.street_name || 'Jl. Gitar',
          block_number: h.block_number || '',
          kk_number: h.kk_number || '',
          head_of_family: h.head_of_family || '',
          occupancy_status: h.occupancy_status || 'tetap',
          family_member_count: h.family_member_count || 1,
          phone: h.phone || '',
          emergency_contact: h.emergency_contact || '',
          notes: h.notes || '',
        });

        const [memRes, billRes, rentalsRes] = await Promise.all([
          supabase
            .from('family_members')
            .select('*')
            .eq('household_id', h.id)
            .order('created_at', { ascending: true }),
          supabase
            .from('ipl_bills')
            .select('*')
            .eq('household_id', h.id)
            .order('period_month', { ascending: false }),
          supabase
            .from('households')
            .select('id, house_code, head_of_family, monthly_ipl_tariff, ipl_payer')
            .eq('owner_household_id', h.id),
        ]);

        const loadedMembers = memRes.data || [];
        setMembers(loadedMembers);
        setBills(billRes.data || []);
        const rentals = rentalsRes.data || [];
        setOwnedRentals(rentals);

        // Prefill default letter form applicant from matched KK member or head of family
        const activeMembers = loadedMembers.filter((m) => m.status === 'aktif');
        const defaultMember =
          activeMembers.find((m) => m.id === profile?.family_member_id) ||
          activeMembers.find(
            (m) => m.full_name?.toLowerCase() === (profile?.full_name || '').toLowerCase()
          ) ||
          activeMembers[0] ||
          null;

        setLetterForm((prev) => {
          if (prev.applicant_name) {
            return {
              ...prev,
              house_address: prev.house_address || h.house_code || '',
              phone: prev.phone || h.phone || profile?.phone || '',
            };
          }
          return {
            ...prev,
            member_id: defaultMember?.id || '',
            applicant_name:
              defaultMember?.full_name || profile?.full_name || h.head_of_family || '',
            nik: defaultMember?.nik || profile?.nik || '',
            gender: defaultMember?.gender === 'P' ? 'Perempuan' : 'Laki-Laki',
            birth_place: defaultMember?.birth_place || '',
            birth_date: defaultMember?.birth_date || '',
            religion: defaultMember?.religion || 'Islam',
            occupation: defaultMember?.occupation || '',
            house_address: h.house_code || '',
            phone: h.phone || profile?.phone || '',
          };
        });

        if (rentals.length > 0) {
          const rentalIds = rentals.map((r) => r.id);
          const { data: rBills } = await supabase
            .from('ipl_bills')
            .select('*, households(house_code, head_of_family)')
            .in('household_id', rentalIds)
            .order('period_month', { ascending: false });
          setRentalBills(rBills || []);
        } else {
          setRentalBills([]);
        }
      } else {
        setMembers([]);
        setBills([]);
        setOwnedRentals([]);
        setRentalBills([]);
        setHouseForm((prev) => ({
          ...prev,
          head_of_family: profile?.full_name || '',
          phone: profile?.phone || '',
          block_number: profile?.requested_house_code || '',
        }));
        setLetterForm((prev) =>
          prev.applicant_name
            ? prev
            : {
                ...prev,
                applicant_name: profile?.full_name || '',
                nik: profile?.nik || '',
                house_address: profile?.requested_house_code || '',
                phone: profile?.phone || '',
              }
        );
      }
    } catch (err) {
      onNotify?.(err.message || 'Gagal memuat data pribadi Anda.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, profile, onNotify]);

  useEffect(() => {
    loadPrivateData();
  }, [loadPrivateData]);

  // Gate when not logged in
  if (!user) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
            Portal Layanan & Data Pribadi Warga
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Halaman ini memuat data terbatas & rahasia yang dilindungi sistem keamanan basis
            data (Row-Level Security). Hanya warga pemilik akun dan Pengurus RT 003 yang dapat
            mengaksesnya.
          </p>

          <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
            {[
              'Lihat & perbarui data rumah serta anggota keluarga sendiri',
              'Cek tagihan, riwayat bayar & tunggakan IPL rumah pribadi',
              'Ajukan Surat Pengantar / Domisili / Izin Renovasi secara daring',
              'Lapor tamu menginap (>1×24 jam), warga baru, atau pengaduan',
            ].map((text) => (
              <div
                key={text}
                className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-xs font-medium text-emerald-900"
              >
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{text}</span>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              Masuk Akun Warga
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-6 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100"
            >
              Daftar Warga Baru
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Save or Register Household
  const handleSaveHousehold = async (e) => {
    e.preventDefault();
    try {
      const code = `${houseForm.street_name.trim()} ${houseForm.block_number.trim()}`.trim();
      if (!houseForm.block_number.trim() || !houseForm.head_of_family.trim()) {
        throw new Error('Blok/Nomor rumah dan Nama Kepala Keluarga wajib diisi.');
      }

      if (household) {
        const { error } = await supabase
          .from('households')
          .update({
            house_code: code,
            street_name: houseForm.street_name.trim(),
            block_number: houseForm.block_number.trim(),
            kk_number: houseForm.kk_number.replace(/\D/g, '') || null,
            head_of_family: houseForm.head_of_family.trim(),
            occupancy_status: houseForm.occupancy_status,
            family_member_count: Number(houseForm.family_member_count) || 1,
            phone: houseForm.phone.trim(),
            emergency_contact: houseForm.emergency_contact.trim(),
            notes: houseForm.notes.trim(),
          })
          .eq('id', household.id);
        if (error) throw error;
        setEditingHouse(false);
        onNotify?.('Data rumah & keluarga berhasil diperbarui.', 'success');
      } else {
        const { error } = await supabase.from('households').insert({
          house_code: code,
          street_name: houseForm.street_name.trim(),
          block_number: houseForm.block_number.trim(),
          kk_number: houseForm.kk_number.replace(/\D/g, '') || null,
          head_of_family: houseForm.head_of_family.trim(),
          occupancy_status: houseForm.occupancy_status,
          monthly_ipl_tariff: defaultTariffForOccupancy(houseForm.occupancy_status),
          family_member_count: Number(houseForm.family_member_count) || 1,
          phone: houseForm.phone.trim(),
          emergency_contact: houseForm.emergency_contact.trim(),
          notes: houseForm.notes.trim(),
          owner_user_id: user.id,
        });
        if (error) throw error;
        await onRefreshProfile?.();
        onNotify?.('Data rumah / KK berhasil didaftarkan ke akun Anda.', 'success');
      }
      await Promise.all([loadPrivateData(), onRefreshPublic?.()]);
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan data rumah.', 'error');
    }
  };

  const openAddMemberModal = () => {
    setEditingMemberId(null);
    setMemberForm({
      full_name: '',
      nik: '',
      relation: members.length === 0 ? 'Kepala Keluarga' : 'Anak',
      gender: 'L',
      birth_place: '',
      birth_date: '',
      religion: 'Islam',
      education: 'SLTA/Sederajat',
      occupation: '',
      blood_type: 'Tidak Tahu',
      marital_status: members.length === 0 ? 'Kawin' : 'Belum Kawin',
      citizenship: 'WNI',
    });
    setMemberModalOpen(true);
  };

  const openEditMemberModal = (m) => {
    setEditingMemberId(m.id);
    setMemberForm({
      full_name: m.full_name || '',
      nik: m.nik || '',
      relation: m.relation || 'Anggota',
      gender: m.gender || 'L',
      birth_place: m.birth_place || '',
      birth_date: m.birth_date || '',
      religion: m.religion || 'Islam',
      education: m.education || 'SLTA/Sederajat',
      occupation: m.occupation || '',
      blood_type: m.blood_type || 'Tidak Tahu',
      marital_status: m.marital_status || 'Belum Kawin',
      citizenship: m.citizenship || 'WNI',
    });
    setMemberModalOpen(true);
  };

  // Add or Update Family Member (Full KK Fields)
  const handleSaveMember = async (e) => {
    e.preventDefault();
    if (!household) return;
    try {
      if (!memberForm.full_name.trim()) throw new Error('Nama anggota keluarga wajib diisi.');
      const cleanNik = memberForm.nik.replace(/\D/g, '');
      if (cleanNik && cleanNik.length !== 16) {
        throw new Error('NIK harus tepat 16 digit angka.');
      }
      const payload = {
        household_id: household.id,
        full_name: memberForm.full_name.trim(),
        nik: cleanNik || null,
        relation: memberForm.relation,
        gender: memberForm.gender,
        birth_place: memberForm.birth_place.trim() || null,
        birth_date: memberForm.birth_date || null,
        religion: memberForm.religion,
        education: memberForm.education,
        occupation: memberForm.occupation.trim() || null,
        blood_type: memberForm.blood_type,
        marital_status: memberForm.marital_status,
        citizenship: memberForm.citizenship,
      };

      if (editingMemberId) {
        const { error } = await supabase
          .from('family_members')
          .update(payload)
          .eq('id', editingMemberId);
        if (error) throw error;
        onNotify?.(`Data ${payload.full_name} berhasil diperbarui.`, 'success');
      } else {
        const { error } = await supabase.from('family_members').insert(payload);
        if (error) throw error;
        onNotify?.(`Anggota KK ${payload.full_name} berhasil ditambahkan.`, 'success');
      }

      setMemberModalOpen(false);
      setEditingMemberId(null);
      await Promise.all([loadPrivateData(), onRefreshPublic?.()]);
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan data anggota KK.', 'error');
    }
  };

  const handleUploadMyKk = async (file) => {
    if (!file || !household) return;
    setUploadingKk(true);
    try {
      const path = await uploadKkDocument(file, household.id);
      const { error } = await supabase
        .from('households')
        .update({ kk_document_path: path })
        .eq('id', household.id);
      if (error) throw error;
      onNotify?.('Arsip scan/foto Kartu Keluarga berhasil diunggah secara privat.', 'success');
      await loadPrivateData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal mengunggah file KK.', 'error');
    } finally {
      setUploadingKk(false);
    }
  };

  const handleOpenMyKk = async () => {
    if (!household?.kk_document_path) return;
    try {
      await openKkDocument(household.kk_document_path);
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuka arsip KK.', 'error');
    }
  };

  const handleDeleteMember = async (id) => {
    try {
      const { error } = await supabase.from('family_members').delete().eq('id', id);
      if (error) throw error;
      onNotify?.('Anggota keluarga dihapus.', 'success');
      await Promise.all([loadPrivateData(), onRefreshPublic?.()]);
    } catch (err) {
      onNotify?.(err.message || 'Gagal menghapus anggota.', 'error');
    }
  };

  // Copy Bank Account Number
  const handleCopyAccountNumber = async () => {
    const acc = paymentChannel?.account_number?.trim();
    if (!acc) return;
    try {
      await navigator.clipboard.writeText(acc);
      setCopiedAccount(true);
      onNotify?.(`Nomor rekening ${acc} berhasil disalin!`, 'success');
      setTimeout(() => setCopiedAccount(false), 2500);
    } catch {
      onNotify?.(`Salin manual nomor rekening: ${acc}`, 'info');
    }
  };

  // Confirm IPL Payment (with optional compressed Transfer/QRIS Proof Photo)
  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!confirmingBill) return;
    setSubmittingPay(true);
    try {
      if (!payForm.payment_reference.trim() && !payProofFile) {
        throw new Error(
          'Mohon isi nomor referensi / keterangan atau unggah foto bukti transfer/QRIS.'
        );
      }

      let proofPath = confirmingBill.proof_path || null;
      if (payProofFile) {
        proofPath = await uploadIplPaymentProof(
          payProofFile,
          confirmingBill.household_id || household?.id,
          confirmingBill.id
        );
      }

      const { error } = await supabase
        .from('ipl_bills')
        .update({
          status: 'menunggu_verifikasi',
          payment_method: payForm.payment_method,
          payment_reference:
            payForm.payment_reference.trim() || 'Terlampir foto bukti transfer/QRIS',
          proof_path: proofPath,
          paid_at: new Date().toISOString(),
        })
        .eq('id', confirmingBill.id);
      if (error) throw error;
      setConfirmingBill(null);
      setPayForm({ payment_method: 'Transfer Bank', payment_reference: '' });
      setPayProofFile(null);
      onNotify?.(
        'Konfirmasi pembayaran & bukti transaksi berhasil dikirim. Bendahara RT akan segera memverifikasi.',
        'success'
      );
      await loadPrivateData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal mengirim konfirmasi pembayaran.', 'error');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleSelectLetterMember = (memberId) => {
    if (!memberId) {
      setLetterForm((prev) => ({
        ...prev,
        member_id: '',
        applicant_name: '',
        nik: '',
        gender: 'Laki-Laki',
        birth_place: '',
        birth_date: '',
        religion: 'Islam',
        occupation: '',
      }));
      return;
    }
    const m = members.find((x) => x.id === memberId);
    if (!m) return;
    const ms = String(m.marital_status || '').toLowerCase();
    const isFemale = m.gender === 'P';
    const inferredMaritalVariant = ms.includes('cerai mati')
      ? isFemale
        ? 'janda_meninggal'
        : 'duda_meninggal'
      : ms.includes('cerai hidup')
      ? isFemale
        ? 'janda_cerai'
        : 'duda_cerai'
      : 'belum_menikah';

    setLetterForm((prev) => ({
      ...prev,
      member_id: m.id,
      applicant_name: m.full_name || '',
      nik: m.nik || '',
      gender: isFemale ? 'Perempuan' : 'Laki-Laki',
      birth_place: m.birth_place || '',
      birth_date: m.birth_date || '',
      religion: m.religion || 'Islam',
      occupation: m.occupation || '',
      house_address: household?.house_code || prev.house_address || '',
      phone: household?.phone || profile?.phone || prev.phone || '',
      marital_cert_variant: inferredMaritalVariant,
    }));
  };

  const handleAddLetterFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    for (const f of incoming) {
      if (!allowedMimes.includes(f.type)) {
        onNotify?.('Format lampiran harus berupa Foto (JPG/PNG/WebP) atau PDF.', 'error');
        return;
      }
      if (f.type === 'application/pdf' && f.size > 2 * 1024 * 1024) {
        onNotify?.(`Ukuran PDF "${f.name}" melebihi batas 2 MB.`, 'error');
        return;
      }
    }
    setPendingLetterFiles((prev) => {
      const combined = [...prev, ...incoming];
      if (combined.length > 3) {
        onNotify?.('Maksimal 3 berkas pendukung per pengajuan surat.', 'error');
        return combined.slice(0, 3);
      }
      return combined;
    });
  };

  const handleRemovePendingLetterFile = (index) => {
    setPendingLetterFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOpenMyLetterAttachment = async (path) => {
    try {
      await openLetterAttachment(path);
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuka berkas lampiran.', 'error');
    }
  };

  // Submit Letter Request (Self-Service Complete Biodata + Opsi 1 Smart Attachments)
  const handleSubmitLetter = async (e) => {
    e.preventDefault();
    setSubmittingLetter(true);
    const uploadedAttachments = [];
    try {
      const isDeathLetter = letterForm.letter_type.toLowerCase().includes('kematian');
      const isMaritalCert = isBelumMenikahRequestType(letterForm.letter_type);
      const selectedMaritalMeta = MARITAL_CERT_VARIANTS.find(
        (v) => v.value === letterForm.marital_cert_variant
      );
      const hasHouseholdKkScan = Boolean(household?.kk_document_path);

      if (!letterForm.applicant_name.trim()) {
        throw new Error('Nama lengkap pemohon / yang diterangkan wajib diisi.');
      }
      if (!letterForm.house_address.trim()) {
        throw new Error('Alamat unit rumah (Jalan / Blok / Nomor) wajib diisi.');
      }
      if (!isDeathLetter && !letterForm.purpose.trim()) {
        throw new Error('Keperluan / uraian surat wajib diisi.');
      }
      if (letterForm.nik && !/^\d{16}$/.test(letterForm.nik.trim())) {
        throw new Error('NIK harus berupa 16 digit angka (atau kosongkan jika belum ada).');
      }
      if (isDeathLetter && !letterForm.death_date) {
        throw new Error('Tanggal meninggal wajib diisi untuk Surat Keterangan Kematian.');
      }
      if (isMaritalCert && selectedMaritalMeta?.needsSpouse) {
        if (!letterForm.spouse_name.trim()) {
          throw new Error(
            `${selectedMaritalMeta.spouseLabel || 'Nama pasangan'} wajib diisi.`
          );
        }
        if (!letterForm.spouse_event_date) {
          throw new Error(
            `${selectedMaritalMeta.dateLabel || 'Tanggal kejadian'} wajib diisi.`
          );
        }
      }
      // Opsi 1: Mandatory attachment only if household does not have saved KK scan yet
      if (!hasHouseholdKkScan && pendingLetterFiles.length === 0) {
        throw new Error(
          'Rumah Anda belum memiliki Arsip Scan KK di profil rumah. Mohon lampirkan minimal 1 foto/PDF pendukung (misal foto KTP atau KK).'
        );
      }

      // Compress & upload supporting files to private bucket letter-attachments
      for (const file of pendingLetterFiles) {
        const meta = await uploadLetterAttachment(file, user.id);
        uploadedAttachments.push(meta);
      }

      const birthInfo =
        letterForm.birth_place || letterForm.birth_date
          ? `${letterForm.birth_place.trim() || '-'}, ${
              letterForm.birth_date ? formatDate(letterForm.birth_date) : '-'
            }`
          : '-';

      const applicantDetails = {
        member_id: letterForm.member_id || null,
        nik: letterForm.nik.trim() || '',
        gender: letterForm.gender || 'Laki-Laki',
        birth_place: letterForm.birth_place.trim() || '',
        birth_date: letterForm.birth_date || '',
        birth_info: birthInfo,
        religion: letterForm.religion || 'Islam',
        occupation: letterForm.occupation.trim() || '',
        phone: letterForm.phone.trim() || household?.phone || profile?.phone || '',
        ...(isDeathLetter
          ? {
              death_date: letterForm.death_date || '',
              death_time: letterForm.death_time.trim() || '',
              death_place: letterForm.death_place.trim() || '',
              death_suket_number: letterForm.death_suket_number.trim() || '',
              death_suket_date: letterForm.death_suket_date || '',
              death_cause: letterForm.death_cause.trim() || 'Sakit',
            }
          : {}),
        ...(isMaritalCert
          ? {
              cert_subtype: 'belum_menikah',
              marital_cert_variant: letterForm.marital_cert_variant || 'belum_menikah',
              spouse_name: letterForm.spouse_name.trim() || '',
              spouse_event_date: letterForm.spouse_event_date || '',
            }
          : {}),
      };

      const finalPurpose =
        letterForm.purpose.trim() ||
        (isDeathLetter
          ? 'Penerbitan Surat Keterangan Kematian berdasarkan laporan ahli waris'
          : '');

      const { error } = await supabase.from('letter_requests').insert({
        user_id: user.id,
        household_id: household?.id || null,
        applicant_name: letterForm.applicant_name.trim(),
        house_address: letterForm.house_address.trim(),
        letter_type: letterForm.letter_type,
        purpose: finalPurpose,
        applicant_details: applicantDetails,
        attachments: uploadedAttachments,
      });
      if (error) throw error;

      setLetterForm((prev) => ({
        ...prev,
        purpose: '',
        death_date: '',
        death_time: '',
        death_place: '',
        death_suket_number: '',
        death_suket_date: '',
        death_cause: 'Sakit',
        spouse_name: '',
        spouse_event_date: '',
      }));
      setPendingLetterFiles([]);
      onNotify?.(
        'Permohonan surat beserta biodata & berkas pendukung berhasil dikirim ke Sekretaris RT.',
        'success'
      );
      await loadPrivateData();
    } catch (err) {
      if (uploadedAttachments.length > 0) {
        await deleteLetterAttachments(uploadedAttachments).catch(() => {});
      }
      onNotify?.(err.message || 'Gagal mengirim permohonan surat.', 'error');
    } finally {
      setSubmittingLetter(false);
    }
  };

  const handleCancelLetter = async (letterObj) => {
    try {
      const { error } = await supabase
        .from('letter_requests')
        .delete()
        .eq('id', letterObj.id);
      if (error) throw error;
      if (Array.isArray(letterObj.attachments) && letterObj.attachments.length > 0) {
        await deleteLetterAttachments(letterObj.attachments).catch(() => {});
      }
      onNotify?.('Permohonan surat dibatalkan.', 'success');
      await loadPrivateData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal membatalkan surat.', 'error');
    }
  };

  const handleAddReportFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    for (const f of incoming) {
      if (!allowedMimes.includes(f.type)) {
        onNotify?.('Format lampiran harus berupa Foto (JPG/PNG/WebP) atau PDF.', 'error');
        return;
      }
      if (f.type === 'application/pdf' && f.size > 2 * 1024 * 1024) {
        onNotify?.(`Ukuran PDF "${f.name}" melebihi batas 2 MB.`, 'error');
        return;
      }
    }
    setPendingReportFiles((prev) => {
      const combined = [...prev, ...incoming];
      if (combined.length > 3) {
        onNotify?.('Maksimal 3 berkas/foto lampiran per laporan.', 'error');
        return combined.slice(0, 3);
      }
      return combined;
    });
  };

  const handleRemovePendingReportFile = (index) => {
    setPendingReportFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOpenMyReportAttachment = async (path) => {
    try {
      await openReportAttachment(path);
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuka lampiran laporan.', 'error');
    }
  };

  const handleCitizenReportFeedback = async (reportId, feedbackStatus, note = '') => {
    setSavingFeedbackId(reportId);
    try {
      if (feedbackStatus === 'perlu_tindak_lanjut' && !note.trim()) {
        throw new Error('Mohon tuliskan catatan singkat mengenai tindak lanjut yang diperlukan.');
      }
      const { error } = await supabase
        .from('resident_reports')
        .update({
          citizen_feedback_status: feedbackStatus,
          citizen_feedback_note: note.trim() || null,
        })
        .eq('id', reportId);
      if (error) throw error;
      setFollowUpReportId(null);
      setFollowUpNote('');
      onNotify?.(
        feedbackStatus === 'sesuai'
          ? 'Terima kasih atas konfirmasi Anda!'
          : 'Catatan tindak lanjut berhasil dikirim dan status dibuka kembali untuk Pengurus RT.',
        'success'
      );
      await loadPrivateData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal mengirim konfirmasi laporan.', 'error');
    } finally {
      setSavingFeedbackId(null);
    }
  };

  // Submit Resident Report (with Category-Specific Private Attachments)
  const handleSubmitReport = async (e) => {
    e.preventDefault();
    setSubmittingReport(true);
    const uploadedAttachments = [];
    try {
      const catCfg =
        REPORT_CATEGORY_CONFIG[reportForm.report_type] ||
        REPORT_CATEGORY_CONFIG.tamu_menginap;

      if (!reportForm.subject.trim() || !reportForm.details.trim()) {
        throw new Error('Judul ringkasan dan uraian detail laporan wajib diisi.');
      }
      if (catCfg.requiredAttachment && pendingReportFiles.length === 0) {
        throw new Error(
          `Untuk kategori ${catCfg.shortLabel}, wajib melampirkan minimal 1 berkas (${catCfg.recommendedDocs}).`
        );
      }

      for (const file of pendingReportFiles) {
        const meta = await uploadReportAttachment(file, user.id, reportForm.report_type);
        uploadedAttachments.push(meta);
      }

      const { error } = await supabase.from('resident_reports').insert({
        user_id: user.id,
        household_id: household?.id || null,
        report_type: reportForm.report_type,
        reporter_name: profile?.full_name || household?.head_of_family || user.email,
        house_address:
          household?.house_code || profile?.requested_house_code || 'Alamat belum diisi',
        subject: reportForm.subject.trim(),
        details: reportForm.details.trim(),
        start_date: catCfg.showDateRange ? reportForm.start_date || null : null,
        end_date: catCfg.showDateRange ? reportForm.end_date || null : null,
        attachments: uploadedAttachments,
      });
      if (error) throw error;
      setReportForm((prev) => ({
        ...prev,
        subject: '',
        details: '',
        start_date: '',
        end_date: '',
      }));
      setPendingReportFiles([]);
      onNotify?.(
        'Laporan beserta lampiran berhasil dikirim secara privat ke Pengurus RT.',
        'success'
      );
      await loadPrivateData();
    } catch (err) {
      if (uploadedAttachments.length > 0) {
        await deleteReportAttachments(uploadedAttachments).catch(() => {});
      }
      onNotify?.(err.message || 'Gagal mengirim laporan.', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  const unpaidBills = bills.filter(
    (b) => b.status === 'belum_bayar' || b.status === 'tunggakan'
  );
  const arrearsCount = bills.filter((b) => b.status === 'tunggakan').length;

  const tabs = [
    { id: 'keluarga', label: 'Data Keluarga', subtitle: 'Rumah & Anggota KK', icon: Home },
    {
      id: 'ipl',
      label: 'Iuran IPL Saya',
      subtitle: 'Tagihan & Bukti Bayar',
      icon: Wallet,
      count: unpaidBills.length,
    },
    { id: 'surat', label: 'Pengajuan Surat', subtitle: 'Pengantar & Izin', icon: FileText },
    {
      id: 'lapor',
      label: 'Lapor & Aspirasi',
      subtitle: 'Tamu, Warga Baru & Saran',
      icon: MessageSquareWarning,
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Banner */}
      <div className="aurora-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-800 to-teal-800 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-50 backdrop-blur-sm">
              <Lock className="h-3.5 w-3.5 text-emerald-200" />
              <span>Area Pribadi & Terenkripsi • Hanya Anda & Pengurus RT</span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Halo, {profile?.full_name || user.email}
            </h1>
            <p className="mt-1 text-sm text-emerald-100">
              {household
                ? `Unit Terdaftar: ${household.house_code} (${OCCUPANCY_LABELS[household.occupancy_status]})`
                : 'Silakan lengkapi data rumah/KK Anda di bawah ini atau tunggu penautan dari Pengurus RT.'}
            </p>
          </div>
          {profile?.is_verified ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-200" />
              Akun Warga Terverifikasi
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 px-3.5 py-2 text-xs font-bold text-amber-100">
              <Clock className="h-4 w-4" />
              Menunggu Verifikasi Pengurus
            </span>
          )}
        </div>
      </div>

      {/* Symmetrical 4-Column Card Navigation */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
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
                  <p className="truncate text-xs font-extrabold sm:text-sm">{t.label}</p>
                  <p
                    className={`truncate text-[10px] font-medium ${
                      active ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    {t.subtitle}
                  </p>
                </div>
                {t.count > 0 && (
                  <span
                    className={`absolute right-2 top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold ${
                      active ? 'bg-amber-300 text-emerald-950' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat data pribadi Anda...
        </div>
      )}

      {/* TAB 1: DATA KELUARGA */}
      {!loading && subTab === 'keluarga' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                {household ? 'Data Rumah & KK Saya' : 'Daftarkan Rumah / KK Anda'}
              </h2>
              {household && !editingHouse && (
                <button
                  type="button"
                  onClick={() => setEditingHouse(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
            </div>

            {household && !editingHouse ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs font-semibold text-slate-500">Alamat Unit Rumah</dt>
                  <dd className="font-bold text-slate-900">{household.house_code}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs font-semibold text-slate-500">Kepala Keluarga</dt>
                  <dd className="font-bold text-slate-900">{household.head_of_family}</dd>
                  {household.kk_number && (
                    <dd className="mt-0.5 font-mono text-xs text-slate-500">
                      No. KK: {household.kk_number}
                    </dd>
                  )}
                </div>
                {household.occupancy_status === 'tidak_tetap' && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                    <p className="font-bold">Info Rumah Kontrakan</p>
                    <p className="mt-0.5">
                      Pemilik: <strong>{household.owner_name || '-'}</strong> • Penanggung IPL:{' '}
                      <strong>{IPL_PAYER_LABELS[household.ipl_payer] || 'Penghuni'}</strong>
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">Status Hunian</dt>
                    <dd className="font-bold text-slate-900">
                      {OCCUPANCY_LABELS[household.occupancy_status]}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <dt className="text-xs font-semibold text-emerald-700">Tarif IPL / Bln</dt>
                    <dd className="font-extrabold text-emerald-800">
                      {formatRupiah(household.monthly_ipl_tariff)}
                    </dd>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">No. HP / WA</dt>
                    <dd className="font-semibold text-slate-800">{household.phone || '-'}</dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">Kontak Darurat</dt>
                    <dd className="font-semibold text-slate-800">
                      {household.emergency_contact || '-'}
                    </dd>
                  </div>
                </div>
                {household.notes && (
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-semibold text-slate-500">Catatan</dt>
                    <dd className="text-slate-700">{household.notes}</dd>
                  </div>
                )}

                {/* Arsip Scan/Foto KK Privat */}
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5">
                  <p className="text-xs font-bold text-emerald-900">
                    Arsip Digital Kartu Keluarga (Privat)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Hanya dapat dilihat oleh keluarga Anda & Ketua RT / Sekretaris (sesuai ART
                    Pasal 1).
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {household.kk_document_path && (
                      <button
                        type="button"
                        onClick={handleOpenMyKk}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-sky-800 ring-1 ring-sky-200 hover:bg-sky-50"
                      >
                        <FileImage className="h-3.5 w-3.5" />
                        Lihat Scan KK
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {uploadingKk
                          ? 'Mengunggah...'
                          : household.kk_document_path
                          ? 'Ganti Scan KK'
                          : 'Unggah Scan/Foto KK'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadMyKk(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              </dl>
            ) : (
              <form onSubmit={handleSaveHousehold} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Jalan *
                    </label>
                    <input
                      type="text"
                      required
                      value={houseForm.street_name}
                      onChange={(e) =>
                        setHouseForm({ ...houseForm, street_name: e.target.value })
                      }
                      placeholder="Jl. Gitar / Jl. Jazz"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Blok / Nomor *
                    </label>
                    <input
                      type="text"
                      required
                      value={houseForm.block_number}
                      onChange={(e) =>
                        setHouseForm({ ...houseForm, block_number: e.target.value })
                      }
                      placeholder="Blok E/11"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Kepala Keluarga *
                    </label>
                    <input
                      type="text"
                      required
                      value={houseForm.head_of_family}
                      onChange={(e) =>
                        setHouseForm({ ...houseForm, head_of_family: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nomor KK (16 Digit)
                    </label>
                    <input
                      type="text"
                      maxLength={16}
                      value={houseForm.kk_number}
                      onChange={(e) =>
                        setHouseForm({
                          ...houseForm,
                          kk_number: e.target.value.replace(/\D/g, ''),
                        })
                      }
                      placeholder="367105..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Status Hunian
                    </label>
                    <select
                      value={houseForm.occupancy_status}
                      onChange={(e) =>
                        setHouseForm({ ...houseForm, occupancy_status: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    >
                      {Object.entries(OCCUPANCY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Jumlah Penghuni
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={houseForm.family_member_count}
                      onChange={(e) =>
                        setHouseForm({ ...houseForm, family_member_count: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      No. HP / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={houseForm.phone}
                      onChange={(e) => setHouseForm({ ...houseForm, phone: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Kontak Darurat
                    </label>
                    <input
                      type="text"
                      value={houseForm.emergency_contact}
                      onChange={(e) =>
                        setHouseForm({ ...houseForm, emergency_contact: e.target.value })
                      }
                      placeholder="Nama & No. HP kerabat"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    Simpan Data Rumah
                  </button>
                  {household && (
                    <button
                      type="button"
                      onClick={() => setEditingHouse(false)}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Family Members — Modern Card Directory */}
          <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Daftar Anggota Keluarga
                    </h2>
                    <p className="text-xs text-slate-500">
                      Privasi terjaga — hanya terlihat oleh keluarga Anda & Pengurus RT 003.
                    </p>
                  </div>
                </div>
              </div>

              {household && (
                <button
                  type="button"
                  onClick={openAddMemberModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-800"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Anggota KK
                </button>
              )}
            </div>

            {!household ? (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                Silakan simpan data rumah / KK Anda terlebih dahulu di kolom sebelah kiri agar
                dapat menambahkan anggota keluarga.
              </div>
            ) : (
              <>
                {/* Mini Composition Summary Chips */}
                <div className="mt-5 grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                      Total Anggota
                    </p>
                    <p className="mt-0.5 text-xl font-extrabold text-emerald-950">
                      {members.length}{' '}
                      <span className="text-xs font-semibold text-emerald-700">Jiwa</span>
                    </p>
                  </div>
                  <div className="rounded-2xl border border-sky-100 bg-sky-50/60 px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700">
                      Laki-laki
                    </p>
                    <p className="mt-0.5 text-xl font-extrabold text-sky-950">
                      {members.filter((m) => m.gender === 'L').length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-rose-100 bg-rose-50/60 px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-rose-700">
                      Perempuan
                    </p>
                    <p className="mt-0.5 text-xl font-extrabold text-rose-950">
                      {members.filter((m) => m.gender === 'P').length}
                    </p>
                  </div>
                </div>

                {/* Member Cards List */}
                <div className="mt-5 space-y-3.5">
                  {members.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/30 p-8 text-center">
                      <Users className="mx-auto h-9 w-9 text-emerald-400" />
                      <p className="mt-2 text-sm font-bold text-slate-700">
                        Belum ada anggota keluarga tercatat
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Klik tombol <strong>+ Tambah Anggota KK</strong> di atas untuk mengisi
                        data sesuai Kartu Keluarga Anda.
                      </p>
                    </div>
                  ) : (
                    members.map((m) => {
                      const age = calculateMemberAge(m.birth_date, m.birth_year);
                      const eligible = isEligibleForActivation(m);
                      const initials = (m.full_name || 'W')
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0].toUpperCase())
                        .join('');
                      const isFemale = m.gender === 'P';

                      return (
                        <div
                          key={m.id}
                          className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white to-slate-50/70 p-4 shadow-2xs transition hover:border-emerald-300 hover:shadow-md sm:p-5"
                        >
                          {/* Top Row: Avatar + Name + Relation + Actions */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3.5 min-w-0">
                              <div
                                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold shadow-xs ${
                                  isFemale
                                    ? 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white'
                                    : 'bg-gradient-to-br from-emerald-600 to-teal-800 text-white'
                                }`}
                              >
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="truncate text-base font-extrabold text-slate-900">
                                    {m.full_name}
                                  </h3>
                                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                    {m.relation}
                                  </span>
                                  {age !== null && (
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                      {age} th
                                    </span>
                                  )}
                                  {eligible && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                                      <Sparkles className="h-2.5 w-2.5" />
                                      Siap Login NIK
                                    </span>
                                  )}
                                </div>

                                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                    <CreditCard className="h-3 w-3 text-emerald-600" />
                                    {m.nik ? maskNik(m.nik) : 'NIK belum diisi'}
                                  </span>
                                  <span className="text-[11px] font-semibold text-slate-500">
                                    {isFemale ? 'Perempuan' : 'Laki-laki'} •{' '}
                                    {m.citizenship || 'WNI'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditMemberModal(m)}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                                title="Edit Anggota KK"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              {perms.canManageHouseholds && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMember(m.id)}
                                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                  title="Hapus Anggota KK"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Structured Detail Grid */}
                          <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                            <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                              <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <div className="min-w-0">
                                <p className="text-[10px] font-semibold text-slate-400">
                                  Tempat, Tanggal Lahir
                                </p>
                                <p className="truncate font-semibold text-slate-700">
                                  {m.birth_place || '-'},{' '}
                                  {m.birth_date ? formatDate(m.birth_date) : m.birth_year || '-'}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                              <Briefcase className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                              <div className="min-w-0">
                                <p className="text-[10px] font-semibold text-slate-400">
                                  Pekerjaan
                                </p>
                                <p className="truncate font-semibold text-slate-700">
                                  {m.occupation || '-'}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                              <GraduationCap className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                              <div className="min-w-0">
                                <p className="text-[10px] font-semibold text-slate-400">
                                  Pendidikan Terakhir
                                </p>
                                <p className="truncate font-semibold text-slate-700">
                                  {m.education || '-'}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                              <div className="flex items-center gap-2 min-w-0">
                                <Heart className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                                <div className="min-w-0">
                                  <p className="text-[10px] font-semibold text-slate-400">
                                    Status & Agama
                                  </p>
                                  <p className="truncate font-semibold text-slate-700">
                                    {m.marital_status || '-'} • {m.religion || '-'}
                                  </p>
                                </div>
                              </div>
                              <span
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-extrabold text-rose-700"
                                title="Golongan Darah"
                              >
                                <Droplets className="h-3 w-3" />
                                {m.blood_type && m.blood_type !== 'Tidak Tahu'
                                  ? `Gol. ${m.blood_type}`
                                  : 'Gol. -'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {!perms.canManageHouseholds && members.length > 0 && (
                  <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-500">
                    Demi menjaga keakuratan Buku Induk RT, penghapusan atau perubahan status
                    anggota KK (pindah/meninggal) dilakukan melalui Sekretaris / Ketua RT.
                  </p>
                )}
              </>
            )}
          </div>

          {/* Owned Rental Units IPL Section (for RT 003 landlords) */}
          {ownedRentals.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-extrabold text-slate-900">
                Pantau Tagihan IPL Unit Kontrakan Milik Anda ({ownedRentals.length} unit)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Unit milik Anda di RT 003:{' '}
                {ownedRentals
                  .map(
                    (r) =>
                      `${r.house_code} (Penanggung: ${IPL_PAYER_LABELS[r.ipl_payer] || 'Penghuni'})`
                  )
                  .join(', ')}
                . Data KK pribadi pengontrak tetap dijaga kerahasiaannya.
              </p>

              {rentalBills.length === 0 ? (
                <p className="mt-4 text-xs text-slate-400">
                  Belum ada tagihan IPL yang diterbitkan untuk unit kontrakan Anda.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-amber-50/60 uppercase text-slate-600">
                        <th className="px-3 py-2.5">Unit</th>
                        <th className="px-3 py-2.5">Periode</th>
                        <th className="px-3 py-2.5">Nominal</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rentalBills.map((rb) => {
                        const meta =
                          IPL_STATUS_META[rb.status] || IPL_STATUS_META.belum_bayar;
                        return (
                          <tr key={rb.id}>
                            <td className="px-3 py-2.5 font-bold text-slate-900">
                              {rb.households?.house_code}
                            </td>
                            <td className="px-3 py-2.5 font-semibold">
                              {formatPeriodMonth(rb.period_month)}
                            </td>
                            <td className="px-3 py-2.5 font-bold">
                              {formatRupiah(rb.amount)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}
                              >
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {rb.status === 'belum_bayar' || rb.status === 'tunggakan' ? (
                                <button
                                  type="button"
                                  onClick={() => setConfirmingBill(rb)}
                                  className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white hover:bg-emerald-700"
                                >
                                  Konfirmasi Bayar
                                </button>
                              ) : (
                                <span className="font-semibold text-emerald-700">
                                  {meta.label}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: IURAN IPL PRIBADI */}
      {!loading && subTab === 'ipl' && (
        <div className="space-y-5">
          {arrearsCount >= 2 && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-extrabold">Perhatian: Terdapat {arrearsCount} Bulan Tunggakan IPL</p>
                <p className="text-xs">
                  Mengacu pada ART Pasal 5, tunggakan 2–3 bulan berturut-turut dapat menerima
                  Surat Peringatan dan penundaan layanan administrasi. Silakan lakukan
                  pembayaran & konfirmasi bukti bayar di bawah ini.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Tagihan & Riwayat Iuran IPL Rumah Saya
                </h2>
                <p className="text-xs text-slate-500">
                  Bersifat rahasia — hanya menampilkan data untuk unit{' '}
                  <strong>{household?.house_code || 'Anda'}</strong>.
                </p>
              </div>
              {household && (
                <div className="rounded-xl bg-emerald-50 px-4 py-2 text-right">
                  <p className="text-[11px] font-semibold text-emerald-700">Tarif Bulanan</p>
                  <p className="text-base font-extrabold text-emerald-900">
                    {formatRupiah(household.monthly_ipl_tariff)}
                  </p>
                </div>
              )}
            </div>

            {/* Kartu Informasi Rekening Kas & QRIS Resmi (Privat — Khusus Warga RT 003 Terverifikasi) */}
            {!profile?.is_verified && !perms.isPengurus ? (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-extrabold">
                    Nomor Rekening &amp; QRIS Resmi Dilindungi (Khusus Warga Terverifikasi)
                  </p>
                  <p className="mt-0.5 leading-relaxed">
                    Demi keamanan kas RT, rincian nomor rekening dan kode QRIS resmi RT 003 akan
                    tampil otomatis setelah akun Anda diverifikasi oleh Pengurus RT.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-900/5 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
                    <Building2 className="h-4 w-4 text-emerald-700" />
                    Kanal Pembayaran Resmi Kas RT 003 / RW 06
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                    <Lock className="h-2.5 w-2.5 text-emerald-600" />
                    Privat Warga Terverifikasi
                  </span>
                </div>

                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-12">
                  {/* Transfer Bank */}
                  <div className="flex flex-col justify-between space-y-3 lg:col-span-7">
                    {paymentChannel?.account_number ? (
                      <div className="rounded-xl border border-emerald-200/70 bg-white p-4 shadow-2xs">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Transfer Bank • {paymentChannel.bank_name || 'Bank Resmi RT 003'}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                          <p className="font-mono text-xl font-black tracking-wider text-slate-900 sm:text-2xl">
                            {paymentChannel.account_number}
                          </p>
                          <button
                            type="button"
                            onClick={handleCopyAccountNumber}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                              copiedAccount
                                ? 'bg-emerald-600 text-white'
                                : 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {copiedAccount ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Tersalin
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Salin No. Rekening
                              </>
                            )}
                          </button>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-600">
                          Atas Nama:{' '}
                          <strong className="text-slate-900">
                            {paymentChannel.account_holder || 'Kas RT 003 / RW 06'}
                          </strong>
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white/80 p-4 text-xs text-slate-600">
                        <p className="font-bold text-slate-800">
                          Nomor rekening belum diatur oleh Bendahara RT
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Pengurus dapat mengisi rincian nomor rekening &amp; QRIS melalui{' '}
                          <em>Panel Admin → Ringkasan</em>.
                        </p>
                      </div>
                    )}

                    <p className="text-xs leading-relaxed text-slate-600">
                      {paymentChannel?.payment_instructions ||
                        rtProfile?.qris_note ||
                        'Jatuh tempo pembayaran IPL adalah tanggal 25 setiap bulan. Warga diperkenankan membayar rapel di muka dan melampirkan bukti transfer di Portal Warga untuk verifikasi Bendahara.'}
                    </p>
                  </div>

                  {/* QRIS Resmi RT 003 */}
                  <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-200/70 bg-white p-4 text-center shadow-2xs lg:col-span-5">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                      <QrCode className="h-4 w-4 text-emerald-700" />
                      <span>QRIS Resmi RT 003</span>
                    </div>

                    {qrisSignedUrl ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setQrisLightboxOpen(true)}
                          className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white p-2 transition hover:border-emerald-400"
                          title="Klik untuk memperbesar QRIS"
                        >
                          <img
                            src={qrisSignedUrl}
                            alt="QRIS Resmi Kas RT 003"
                            className="h-36 w-auto object-contain sm:h-40"
                          />
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                            <ZoomIn className="h-3 w-3" />
                            Ketuk untuk perbesar
                          </span>
                        </button>
                        <p className="mt-1.5 text-[11px] font-semibold text-slate-600">
                          {paymentChannel?.qris_merchant_name ||
                            'Kas RT 003 / RW 06 Taman Cipondoh Permai'}
                        </p>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await downloadQrisImage(
                                qrisSignedUrl,
                                'QRIS-Kas-RT003-RW06.png'
                              );
                              onNotify?.(
                                'Gambar QRIS diunduh. Bisa langsung di-upload dari aplikasi m-Banking / e-Wallet.',
                                'success'
                              );
                            } catch (err) {
                              onNotify?.(
                                err.message || 'Gagal menyimpan gambar QRIS.',
                                'error'
                              );
                            }
                          }}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Simpan Gambar QRIS ke HP
                        </button>
                      </>
                    ) : (
                      <div className="py-5 text-slate-400">
                        <QrCode className="mx-auto h-9 w-9 text-slate-300" />
                        <p className="mt-1.5 text-[11px] font-semibold">
                          Gambar QRIS belum diunggah Bendahara
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {!household ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                Akun Anda belum tertaut dengan unit rumah. Daftarkan data rumah di tab{' '}
                <strong>Data Keluarga Saya</strong> atau hubungi Sekretaris/Bendahara RT.
              </div>
            ) : bills.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                Belum ada tagihan IPL yang diterbitkan untuk unit rumah Anda.
              </div>
            ) : (
              <>
                {/* Mobile Personal IPL Cards (< md) */}
                <div className="mt-4 space-y-3 md:hidden">
                  {bills.map((bill) => {
                    const meta = IPL_STATUS_META[bill.status] || IPL_STATUS_META.belum_bayar;
                    return (
                      <div
                        key={bill.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-extrabold text-slate-900">
                              {formatPeriodMonth(bill.period_month)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Jatuh Tempo: {formatDate(bill.due_date)}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                          <span className="text-[11px] font-semibold text-slate-500">Nominal</span>
                          <span className="text-base font-extrabold text-emerald-800">
                            {formatRupiah(bill.amount)}
                          </span>
                        </div>
                        {(bill.payment_reference || bill.admin_notes || bill.proof_path) && (
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span>
                              {bill.payment_reference
                                ? `${bill.payment_method || 'Bayar'}: ${bill.payment_reference}`
                                : bill.admin_notes}
                            </span>
                            {bill.proof_path && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await openIplPaymentProof(bill.proof_path);
                                  } catch (err) {
                                    onNotify?.(
                                      err.message || 'Gagal membuka bukti bayar.',
                                      'error'
                                    );
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2 py-0.5 font-bold text-sky-800 hover:bg-sky-50"
                              >
                                <FileImage className="h-3 w-3" />
                                Lihat Bukti
                              </button>
                            )}
                          </div>
                        )}
                        {(bill.status === 'belum_bayar' || bill.status === 'tunggakan') && (
                          <button
                            type="button"
                            onClick={() => setConfirmingBill(bill)}
                            className="mt-3 w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                          >
                            Konfirmasi Pembayaran
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop & Tablet Personal IPL Table (>= md) */}
                <div className="mt-5 hidden overflow-x-auto md:block">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                      <th className="px-4 py-3">Periode</th>
                      <th className="px-4 py-3">Jatuh Tempo</th>
                      <th className="px-4 py-3">Nominal</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Keterangan</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bills.map((bill) => {
                      const meta = IPL_STATUS_META[bill.status] || IPL_STATUS_META.belum_bayar;
                      return (
                        <tr key={bill.id}>
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {formatPeriodMonth(bill.period_month)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {formatDate(bill.due_date)}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-800">
                            {formatRupiah(bill.amount)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            <div>
                              {bill.payment_reference
                                ? `${bill.payment_method || 'Bayar'}: ${bill.payment_reference}`
                                : bill.admin_notes || '-'}
                            </div>
                            {bill.proof_path && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await openIplPaymentProof(bill.proof_path);
                                  } catch (err) {
                                    onNotify?.(
                                      err.message || 'Gagal membuka bukti bayar.',
                                      'error'
                                    );
                                  }
                                }}
                                className="mt-1 inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10.5px] font-bold text-sky-800 hover:bg-sky-100"
                              >
                                <FileImage className="h-3 w-3" />
                                Lihat Bukti Bayar
                                <ExternalLink className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {bill.status === 'belum_bayar' || bill.status === 'tunggakan' ? (
                              <button
                                type="button"
                                onClick={() => setConfirmingBill(bill)}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                Konfirmasi Bayar
                              </button>
                            ) : bill.status === 'menunggu_verifikasi' ? (
                              <span className="text-xs font-semibold text-sky-700">
                                Dicek Bendahara
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-emerald-700">
                                Terverifikasi ✓
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>

          {/* Owned Rental Units IPL Section (for RT 003 landlords) */}
          {ownedRentals.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-extrabold text-slate-900">
                Pantau Tagihan IPL Unit Kontrakan Milik Anda ({ownedRentals.length} unit)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Unit milik Anda di RT 003:{' '}
                {ownedRentals
                  .map(
                    (r) =>
                      `${r.house_code} (Penanggung: ${IPL_PAYER_LABELS[r.ipl_payer] || 'Penghuni'})`
                  )
                  .join(', ')}
                . Data KK pribadi pengontrak tetap dijaga kerahasiaannya.
              </p>

              {rentalBills.length === 0 ? (
                <p className="mt-4 text-xs text-slate-400">
                  Belum ada tagihan IPL yang diterbitkan untuk unit kontrakan Anda.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-amber-50/60 uppercase text-slate-600">
                        <th className="px-3 py-2.5">Unit</th>
                        <th className="px-3 py-2.5">Periode</th>
                        <th className="px-3 py-2.5">Nominal</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rentalBills.map((rb) => {
                        const meta =
                          IPL_STATUS_META[rb.status] || IPL_STATUS_META.belum_bayar;
                        return (
                          <tr key={rb.id}>
                            <td className="px-3 py-2.5 font-bold text-slate-900">
                              {rb.households?.house_code}
                            </td>
                            <td className="px-3 py-2.5 font-semibold">
                              {formatPeriodMonth(rb.period_month)}
                            </td>
                            <td className="px-3 py-2.5 font-bold">
                              {formatRupiah(rb.amount)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}
                              >
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {rb.status === 'belum_bayar' || rb.status === 'tunggakan' ? (
                                <button
                                  type="button"
                                  onClick={() => setConfirmingBill(rb)}
                                  className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white hover:bg-emerald-700"
                                >
                                  Konfirmasi Bayar
                                </button>
                              ) : (
                                <span className="font-semibold text-emerald-700">
                                  {meta.label}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PENGAJUAN SURAT MANDIRI + LIVE PREVIEW */}
      {!loading && subTab === 'surat' && (() => {
        const isDeathLetter = letterForm.letter_type.toLowerCase().includes('kematian');
        const isMaritalCert = isBelumMenikahRequestType(letterForm.letter_type);
        const maritalVariantMeta =
          MARITAL_CERT_VARIANTS.find((v) => v.value === letterForm.marital_cert_variant) ||
          MARITAL_CERT_VARIANTS[0];
        const activeKkMembers = members.filter((m) => m.status === 'aktif');
        const guide = getLetterAttachmentGuide(letterForm.letter_type);
        const hasHouseholdKkScan = Boolean(household?.kk_document_path);
        const nikLen = (letterForm.nik || '').trim().length;
        const inputCls =
          'h-10 w-full rounded-xl border border-slate-200/90 bg-slate-50/50 px-3.5 text-sm text-slate-800 transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-emerald-500/15';

        const quickPurposes = isMaritalCert
          ? [
              'Pengurusan IFG Pensiunan',
              'Pengurusan Administrasi Pernikahan (KUA / Catatan Sipil)',
              'Persyaratan Melamar Pekerjaan / Beasiswa',
              'Pengurusan Administrasi Pensiun / Perbankan',
            ]
          : [
              'Pengurusan Perpanjangan / Pembuatan KTP-el di Kelurahan Cipondoh',
              'Pengurusan Pembuatan SKCK di Kepolisian',
              'Pengurusan Pembaruan Data Kartu Keluarga (KK)',
              'Mengurus Surat Keterangan Waris / Administrasi Bank',
            ];

        return (
          <div className="space-y-6">
            {/* Split-Screen: Left = Modern Form Card, Right = Sticky Kertas A4 Live Preview */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-sm lg:col-span-6">
                {/* Symmetrical Top Header Band (Matches Live Preview Header) */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-900 px-5 py-3 text-white">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                      <FileText className="h-4 w-4 text-emerald-200" />
                    </div>
                    <div>
                      <h2 className="text-sm font-extrabold tracking-wide">
                        Pengajuan Surat Mandiri
                      </h2>
                      <p className="text-[10.5px] text-emerald-100/90">
                        Pilih anggota KK atau isi mandiri • Cek pratinjau sebelum kirim
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-50 ring-1 ring-white/25">
                    <Lock className="h-2.5 w-2.5 text-emerald-200" />
                    Layanan Privat
                  </span>
                </div>

                <form
                  onSubmit={handleSubmitLetter}
                  className="divide-y divide-slate-100 p-5 sm:p-6"
                >
                  {/* STEP 1: JENIS SURAT & PILIH ANGGOTA KK */}
                  <div className="space-y-3.5 pb-5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-extrabold text-white">
                        1
                      </span>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                        Jenis Layanan &amp; Pemohon
                      </h3>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                        Jenis Surat Resmi <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={letterForm.letter_type}
                        onChange={(e) =>
                          setLetterForm({ ...letterForm, letter_type: e.target.value })
                        }
                        className="h-10.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-bold text-slate-800 shadow-2xs transition focus:border-emerald-500 focus:outline-none focus:ring-3 focus:ring-emerald-500/15"
                      >
                        {LETTER_TYPES.map((lt) => (
                          <option key={lt} value={lt}>
                            {lt}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Interactive Member Quick-Pick Pills */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                          Isi Cepat dari Anggota KK
                        </span>
                        <span className="text-[10.5px] text-slate-400">
                          Klik nama untuk isi otomatis
                        </span>
                      </div>

                      {activeKkMembers.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {activeKkMembers.map((m) => {
                            const selected = letterForm.member_id === m.id;
                            const initials = (m.full_name || 'W')
                              .split(' ')
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0]?.toUpperCase())
                              .join('');
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => handleSelectLetterMember(m.id)}
                                className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition ${
                                  selected
                                    ? 'border-emerald-600 bg-emerald-50/90 text-emerald-950 shadow-2xs ring-2 ring-emerald-500/15'
                                    : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-emerald-300 hover:bg-white'
                                }`}
                              >
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold ${
                                    selected
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-slate-200/80 text-slate-600'
                                  }`}
                                >
                                  {initials}
                                </span>
                                <span className="leading-tight">
                                  <span className="block font-bold">{m.full_name}</span>
                                  <span className="block text-[10px] text-slate-500">
                                    {m.relation}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => handleSelectLetterMember('')}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                              !letterForm.member_id
                                ? 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-500/15'
                                : 'border-dashed border-slate-300 bg-white text-slate-600 hover:border-slate-400'
                            }`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Isi Manual
                          </button>
                        </div>
                      ) : (
                        <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 ring-1 ring-slate-200/70">
                          Daftar anggota KK belum diisi di tab <em>Data Keluarga</em> — silakan
                          ketik biodata pemohon di bawah ini.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* STEP 2: IDENTITAS / BIODATA PADA SURAT */}
                  <div className="space-y-3.5 py-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-extrabold text-white">
                          2
                        </span>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                          {isDeathLetter ? 'Identitas Jenazah' : 'Biodata pada Surat'}
                        </h3>
                      </div>
                      <span className="text-[10.5px] font-medium text-slate-400">
                        Dapat disunting mandiri
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Nama Lengkap (sesuai KTP/KK) <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={letterForm.applicant_name}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, applicant_name: e.target.value })
                          }
                          placeholder="Masukkan nama lengkap tanpa singkatan"
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-xs font-semibold text-slate-600">
                            NIK (16 Digit)
                          </label>
                          {nikLen > 0 && (
                            <span
                              className={`font-mono text-[10px] font-bold ${
                                nikLen === 16 ? 'text-emerald-600' : 'text-amber-600'
                              }`}
                            >
                              {nikLen}/16
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          maxLength={16}
                          value={letterForm.nik}
                          onChange={(e) =>
                            setLetterForm({
                              ...letterForm,
                              nik: e.target.value.replace(/\D/g, ''),
                            })
                          }
                          placeholder="367105xxxxxxxxxx"
                          className={`${inputCls} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Jenis Kelamin
                        </label>
                        <select
                          value={letterForm.gender}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, gender: e.target.value })
                          }
                          className={inputCls}
                        >
                          <option value="Laki-Laki">Laki-Laki</option>
                          <option value="Perempuan">Perempuan</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Tempat Lahir
                        </label>
                        <input
                          type="text"
                          value={letterForm.birth_place}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, birth_place: e.target.value })
                          }
                          placeholder="Contoh: Tangerang"
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Tanggal Lahir
                        </label>
                        <input
                          type="date"
                          value={letterForm.birth_date}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, birth_date: e.target.value })
                          }
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Agama
                        </label>
                        <select
                          value={letterForm.religion}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, religion: e.target.value })
                          }
                          className={inputCls}
                        >
                          {RELIGIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Pekerjaan
                        </label>
                        <input
                          type="text"
                          value={letterForm.occupation}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, occupation: e.target.value })
                          }
                          placeholder="Karyawan Swasta / Pelajar / IRT"
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          Alamat Unit Rumah <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={letterForm.house_address}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, house_address: e.target.value })
                          }
                          placeholder="Jl. Gitar Blok F/14"
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          No. WhatsApp Pemohon
                        </label>
                        <input
                          type="text"
                          value={letterForm.phone}
                          onChange={(e) =>
                            setLetterForm({ ...letterForm, phone: e.target.value })
                          }
                          placeholder="08xxxxxxxxxx"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    {/* Sub-panel Khusus Surat Keterangan Belum Menikah / Janda / Duda */}
                    {isMaritalCert && (
                      <div className="mt-4 space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                            Keterangan Status Pernikahan
                          </p>
                          <span className="text-[10px] font-semibold text-emerald-700">
                            Otomatis masuk paragraf surat
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Status yang Diterangkan <span className="text-rose-500">*</span>
                            </label>
                            <select
                              value={letterForm.marital_cert_variant}
                              onChange={(e) =>
                                setLetterForm({
                                  ...letterForm,
                                  marital_cert_variant: e.target.value,
                                })
                              }
                              className={`${inputCls} bg-white font-semibold`}
                            >
                              {MARITAL_CERT_VARIANTS.map((v) => (
                                <option key={v.value} value={v.value}>
                                  {v.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {maritalVariantMeta.needsSpouse && (
                            <>
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-600">
                                  {maritalVariantMeta.spouseLabel}{' '}
                                  <span className="text-rose-500">*</span>
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={letterForm.spouse_name}
                                  onChange={(e) =>
                                    setLetterForm({
                                      ...letterForm,
                                      spouse_name: e.target.value,
                                    })
                                  }
                                  placeholder="Contoh: Agus Dumadi bin Soepardi..."
                                  className={`${inputCls} bg-white`}
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-600">
                                  {maritalVariantMeta.dateLabel}{' '}
                                  <span className="text-rose-500">*</span>
                                </label>
                                <input
                                  type="date"
                                  required
                                  value={letterForm.spouse_event_date}
                                  onChange={(e) =>
                                    setLetterForm({
                                      ...letterForm,
                                      spouse_event_date: e.target.value,
                                    })
                                  }
                                  className={`${inputCls} bg-white`}
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Sub-panel Khusus Surat Keterangan Kematian */}
                    {isDeathLetter && (
                      <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                            Keterangan Meninggal Dunia
                          </p>
                          <span className="text-[10px] font-semibold text-slate-500">
                            Bagian II Surat
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Tanggal Meninggal <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="date"
                              required
                              value={letterForm.death_date}
                              onChange={(e) =>
                                setLetterForm({ ...letterForm, death_date: e.target.value })
                              }
                              className={`${inputCls} bg-white`}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Waktu Meninggal
                            </label>
                            <input
                              type="text"
                              value={letterForm.death_time}
                              onChange={(e) =>
                                setLetterForm({ ...letterForm, death_time: e.target.value })
                              }
                              placeholder="Pukul 06.16 WIB"
                              className={`${inputCls} bg-white`}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Tempat Meninggal
                            </label>
                            <input
                              type="text"
                              value={letterForm.death_place}
                              onChange={(e) =>
                                setLetterForm({ ...letterForm, death_place: e.target.value })
                              }
                              placeholder="RSUD Kota Tangerang / Kediaman"
                              className={`${inputCls} bg-white`}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Penyebab
                            </label>
                            <input
                              type="text"
                              value={letterForm.death_cause}
                              onChange={(e) =>
                                setLetterForm({ ...letterForm, death_cause: e.target.value })
                              }
                              placeholder="Sakit"
                              className={`${inputCls} bg-white`}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Nomor SUKET Kematian RS
                            </label>
                            <input
                              type="text"
                              value={letterForm.death_suket_number}
                              onChange={(e) =>
                                setLetterForm({
                                  ...letterForm,
                                  death_suket_number: e.target.value,
                                })
                              }
                              placeholder="No. Surat RS (isi - jika di rumah)"
                              className={`${inputCls} bg-white`}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Tanggal SUKET RS (Opsional)
                            </label>
                            <input
                              type="date"
                              value={letterForm.death_suket_date}
                              onChange={(e) =>
                                setLetterForm({
                                  ...letterForm,
                                  death_suket_date: e.target.value,
                                })
                              }
                              className={`${inputCls} bg-white`}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* STEP 3: KEPERLUAN / CATATAN */}
                  <div className="space-y-2.5 py-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-extrabold text-white">
                          3
                        </span>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                          {isDeathLetter
                            ? 'Catatan Pengantar (Opsional)'
                            : 'Keperluan Surat'}
                          {!isDeathLetter && <span className="ml-0.5 text-rose-500">*</span>}
                        </h3>
                      </div>
                      {isDeathLetter && (
                        <span className="text-[10.5px] text-slate-400">
                          Tidak tercetak di naskah surat
                        </span>
                      )}
                    </div>

                    {!isDeathLetter && (
                      <div className="flex flex-wrap gap-1.5">
                        {quickPurposes.map((qp) => (
                          <button
                            key={qp}
                            type="button"
                            onClick={() => setLetterForm({ ...letterForm, purpose: qp })}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-900"
                          >
                            + {qp.replace(/^Pengurusan |^Mengurus /, '')}
                          </button>
                        ))}
                      </div>
                    )}

                    <textarea
                      rows={isDeathLetter ? 2 : 3}
                      required={!isDeathLetter}
                      value={letterForm.purpose}
                      onChange={(e) => setLetterForm({ ...letterForm, purpose: e.target.value })}
                      placeholder={
                        isDeathLetter
                          ? 'Opsional: tuliskan pesan tambahan untuk Sekretaris RT bila diperlukan...'
                          : 'Tuliskan keperluan secara resmi, contoh: Mengurus Surat Keterangan Waris...'
                      }
                      className="w-full rounded-xl border border-slate-200/90 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-emerald-500/15"
                    />
                  </div>

                  {/* STEP 4: LAMPIRAN BERKAS PENDUKUNG (CLEAN UNIFIED UPLOADER) */}
                  <div className="space-y-3 py-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-extrabold text-white">
                          4
                        </span>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                          Berkas Pendukung Verifikasi
                        </h3>
                      </div>

                      {hasHouseholdKkScan ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          Scan KK Tersimpan • Opsional
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                          <AlertTriangle className="h-3 w-3 text-amber-600" />
                          Wajib min. 1 berkas *
                        </span>
                      )}
                    </div>

                    {/* Unified Calm Info Strip */}
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-slate-600">
                      <p>
                        <strong className="text-slate-800">Dokumen disarankan:</strong>{' '}
                        {guide.recommendedDocs}.
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {hasHouseholdKkScan
                          ? 'Arsip Scan KK rumah Anda sudah tersedia bagi Sekretaris RT (tidak perlu unggah ulang KK).'
                          : 'Rumah Anda belum mengunggah Scan KK di tab Data Keluarga — mohon lampirkan minimal 1 foto/PDF KTP atau KK.'}
                      </p>
                    </div>

                    {/* Staged Files List */}
                    {pendingLetterFiles.length > 0 && (
                      <div className="space-y-1.5">
                        {pendingLetterFiles.map((f, idx) => (
                          <div
                            key={`${f.name}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 px-3.5 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <Paperclip className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span className="truncate font-semibold text-slate-800">
                                {f.name}
                              </span>
                              <span className="shrink-0 text-[10.5px] text-slate-400">
                                ({Math.max(1, Math.round(f.size / 1024))} KB)
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemovePendingLetterFile(idx)}
                              className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus lampiran"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Modern Dropzone Button */}
                    {pendingLetterFiles.length < 3 && (
                      <label className="group flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 transition hover:border-emerald-500 hover:bg-emerald-50/30">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 transition group-hover:bg-emerald-600 group-hover:text-white">
                          <Upload className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-800 group-hover:text-emerald-900">
                            {pendingLetterFiles.length === 0
                              ? 'Ambil Foto Kamera / Pilih Berkas Pendukung'
                              : `+ Tambah Berkas Lainnya (${pendingLetterFiles.length}/3)`}
                          </p>
                          <p className="truncate text-[10.5px] text-slate-500">
                            JPG, PNG, atau PDF (maks. 3 file) • Kompresi otomatis &amp; terenkripsi
                            privat
                          </p>
                        </div>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            handleAddLetterFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* FOOTER ACTION BAR */}
                  <div className="space-y-3 pt-5">
                    {/* Mobile & Tablet Live Preview Toggle */}
                    <div className="lg:hidden">
                      <button
                        type="button"
                        onClick={() => setShowMobilePreview((v) => !v)}
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
                      >
                        {showMobilePreview ? (
                          <>
                            <EyeOff className="h-4 w-4 text-emerald-700" />
                            Sembunyikan Live Preview Surat
                          </>
                        ) : (
                          <>
                            <Eye className="h-4 w-4 text-emerald-700" />
                            Lihat Live Preview Wujud Surat
                          </>
                        )}
                      </button>

                      {showMobilePreview && (
                        <div className="mt-3">
                          <LetterLivePreview
                            letterForm={letterForm}
                            rtProfile={rtProfile}
                            officials={officials}
                          />
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={submittingLetter}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-sm font-bold text-white shadow-md shadow-emerald-900/15 transition hover:from-emerald-800 hover:to-teal-800 disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      {submittingLetter
                        ? 'Mengirim Pengajuan & Mengunggah Berkas...'
                        : 'Kirim Permohonan Surat ke Sekretaris RT'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Right Pane on Desktop: Sticky Live Preview Kertas A4 */}
              <div className="hidden lg:col-span-6 lg:sticky lg:top-24 lg:block">
                <LetterLivePreview
                  letterForm={letterForm}
                  rtProfile={rtProfile}
                  officials={officials}
                />
              </div>
            </div>

          {/* Bottom Full-Width Section: Riwayat & Status Surat Saya */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Riwayat &amp; Status Surat Saya ({letters.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Pantau progres verifikasi Sekretaris RT hingga penandatanganan &amp; stempel Ketua
              RT.
            </p>
            <div className="mt-4">
              {letters.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400">
                  Anda belum pernah mengajukan surat pengantar/keterangan.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {letters.map((l) => {
                    const meta = LETTER_STATUS_META[l.status] || LETTER_STATUS_META.diajukan;
                    const d = l.applicant_details || {};
                    const currentStep = meta.step || 0;
                    const steps = [
                      { num: 1, label: 'Diajukan' },
                      { num: 2, label: 'Cek Sekretaris' },
                      { num: 3, label: 'Paraf & TTD RT' },
                      { num: 4, label: 'Selesai' },
                    ];

                    return (
                      <div
                        key={l.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-extrabold text-slate-900">{l.letter_type}</p>
                            <p className="text-xs text-slate-500">
                              Pemohon:{' '}
                              <strong className="text-slate-700">{l.applicant_name}</strong> •{' '}
                              {l.house_address}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Diajukan {formatDate(l.created_at)}
                              {d.nik ? ` • NIK ${maskNik(d.nik)}` : ''}
                            </p>
                          </div>
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                          >
                            {meta.shortLabel || meta.label}
                          </span>
                        </div>

                        {/* 4-Stage Progress Bar */}
                        {l.status !== 'ditolak' && (
                          <div className="mt-3 grid grid-cols-4 gap-1.5">
                            {steps.map((st) => {
                              const reached = currentStep >= st.num;
                              return (
                                <div key={st.num} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      reached ? 'bg-emerald-600' : 'bg-slate-200'
                                    }`}
                                  />
                                  <p
                                    className={`text-center text-[10px] font-bold ${
                                      reached ? 'text-emerald-800' : 'text-slate-400'
                                    }`}
                                  >
                                    {st.label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <p className="mt-3 text-xs leading-relaxed text-slate-700">
                          <span className="font-semibold text-slate-500">Keperluan:</span>{' '}
                          {l.purpose}
                        </p>

                        {/* Lampiran Berkas Pendukung Saya */}
                        {Array.isArray(l.attachments) && l.attachments.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-[10.5px] font-bold text-slate-400">
                              Lampiran:
                            </span>
                            {l.attachments.map((att, idx) => (
                              <button
                                key={att.path || idx}
                                type="button"
                                onClick={() => handleOpenMyLetterAttachment(att.path)}
                                className="inline-flex max-w-full items-center gap-1 rounded-lg border border-sky-200 bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-50"
                              >
                                <Paperclip className="h-3 w-3 shrink-0 text-sky-600" />
                                <span className="max-w-[160px] truncate">
                                  {att.label || `Berkas ${idx + 1}`}
                                </span>
                                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Status Explanation & Admin Notes (Opsi A) */}
                        <div
                          className={`mt-3 rounded-xl border p-3 text-xs ${
                            l.status === 'selesai'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                              : l.status === 'menunggu_ttd'
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-950'
                              : l.status === 'ditolak'
                              ? 'border-rose-200 bg-rose-50 text-rose-950'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          {l.letter_number && (
                            <p className="mb-1 font-mono text-xs font-extrabold">
                              Nomor Surat: {l.letter_number}
                            </p>
                          )}
                          <p className="leading-relaxed">{meta.citizenHint}</p>
                          {l.admin_notes && (
                            <div className="mt-2 rounded-lg bg-white/80 p-2 text-slate-800 ring-1 ring-black/5">
                              <span className="font-bold">Catatan Pengurus:</span> {l.admin_notes}
                            </div>
                          )}
                        </div>

                        {l.status === 'diajukan' && (
                          <div className="mt-3 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleCancelLetter(l)}
                              className="text-xs font-semibold text-rose-600 hover:underline"
                            >
                              Batalkan Pengajuan
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          </div>
        );
      })()}

      {/* TAB 4: LAPOR TAMU / WARGA BARU / PENGADUAN & ASPIRASI (MODERN + LAMPIRAN DINAMIS) */}
      {!loading && subTab === 'lapor' && (() => {
        const catCfg =
          REPORT_CATEGORY_CONFIG[reportForm.report_type] ||
          REPORT_CATEGORY_CONFIG.tamu_menginap;
        const reportInputCls =
          'h-10 w-full rounded-xl border border-slate-200/90 bg-slate-50/50 px-3.5 text-sm text-slate-800 transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-emerald-500/15';

        const categoryTiles = [
          { key: 'tamu_menginap', icon: Users },
          { key: 'warga_baru', icon: Home },
          { key: 'pekerja_art', icon: Briefcase },
          { key: 'warga_pindah', icon: ExternalLink },
          { key: 'pengaduan', icon: AlertTriangle },
          { key: 'aspirasi', icon: Sparkles },
        ];

        return (
          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* LEFT CARD: MODERN REPORT FORM */}
            <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-sm lg:col-span-6">
              {/* Symmetrical Emerald Header Band */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-900 px-5 py-3 text-white">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                    <MessageSquareWarning className="h-4 w-4 text-emerald-200" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold tracking-wide">
                      Lapor Tamu, Warga Baru &amp; Aspirasi
                    </h2>
                    <p className="text-[10.5px] text-emerald-100/90">
                      Pelaksanaan wajib lapor ART Pasal 1 &amp; 2 serta pengaduan lingkungan
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-50 ring-1 ring-white/25">
                  <Lock className="h-2.5 w-2.5 text-emerald-200" />
                  {catCfg.artRef}
                </span>
              </div>

              <form
                onSubmit={handleSubmitReport}
                className="divide-y divide-slate-100 p-5 sm:p-6"
              >
                {/* STEP 1: PILIH KATEGORI LAPORAN (6 MODERN ICON CARDS) */}
                <div className="space-y-3 pb-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-extrabold text-white">
                        1
                      </span>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                        Pilih Jenis Laporan <span className="text-rose-500">*</span>
                      </h3>
                    </div>
                    <span className="text-[10.5px] text-slate-400">Ketuk kategori</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {categoryTiles.map(({ key, icon: Icon }) => {
                      const cfg = REPORT_CATEGORY_CONFIG[key];
                      const active = reportForm.report_type === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setReportForm((prev) => ({ ...prev, report_type: key }))
                          }
                          className={`group flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-50/90 text-emerald-950 shadow-2xs ring-2 ring-emerald-500/15'
                              : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-emerald-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                                active
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-white text-emerald-700 ring-1 ring-slate-200 group-hover:bg-emerald-50'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            {cfg.requiredAttachment && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                                  active
                                    ? 'bg-amber-200/80 text-amber-950'
                                    : 'bg-slate-200/70 text-slate-600'
                                }`}
                              >
                                +ID
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-extrabold leading-tight">
                              {cfg.shortLabel}
                            </p>
                            <p className="mt-0.5 text-[10px] text-slate-500">{cfg.subHint}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* STEP 2: RINGKASAN, PERIODE & URAIAN */}
                <div className="space-y-3.5 py-5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-extrabold text-white">
                      2
                    </span>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                      Detail {catCfg.shortLabel}
                    </h3>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Judul / Ringkasan <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={reportForm.subject}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, subject: e.target.value })
                      }
                      placeholder={catCfg.subjectPlaceholder}
                      className={reportInputCls}
                    />
                  </div>

                  {catCfg.showDateRange && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          {catCfg.startLabel}
                        </label>
                        <input
                          type="date"
                          value={reportForm.start_date}
                          onChange={(e) =>
                            setReportForm({ ...reportForm, start_date: e.target.value })
                          }
                          className={reportInputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-600">
                          {catCfg.endLabel || 'Tanggal Selesai (Opsional)'}
                        </label>
                        <input
                          type="date"
                          value={reportForm.end_date}
                          onChange={(e) =>
                            setReportForm({ ...reportForm, end_date: e.target.value })
                          }
                          className={reportInputCls}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Uraian Lengkap <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={reportForm.details}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, details: e.target.value })
                      }
                      placeholder={catCfg.detailsPlaceholder}
                      className="w-full rounded-xl border border-slate-200/90 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-emerald-500/15"
                    />
                  </div>
                </div>

                {/* STEP 3: LAMPIRAN DOKUMEN RELEVAN (PRIVAT & TERENKRIPSI) */}
                <div className="space-y-3 py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-extrabold text-white">
                        3
                      </span>
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                        Lampiran Dokumen / Foto
                      </h3>
                    </div>

                    {catCfg.requiredAttachment ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                        <AlertTriangle className="h-3 w-3 text-amber-600" />
                        Wajib min. 1 foto/berkas *
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        Disarankan / Opsional
                      </span>
                    )}
                  </div>

                  {/* Calm Info Strip */}
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-slate-600">
                    <p>
                      <strong className="text-slate-800">Berkas relevan:</strong>{' '}
                      {catCfg.recommendedDocs}.
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      <Lock className="mr-1 inline h-3 w-3 text-emerald-600" />
                      {catCfg.privacyNote}.
                    </p>
                  </div>

                  {/* Staged Files */}
                  {pendingReportFiles.length > 0 && (
                    <div className="space-y-1.5">
                      {pendingReportFiles.map((f, idx) => (
                        <div
                          key={`${f.name}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 px-3.5 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Paperclip className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span className="truncate font-semibold text-slate-800">
                              {f.name}
                            </span>
                            <span className="shrink-0 text-[10.5px] text-slate-400">
                              ({Math.max(1, Math.round(f.size / 1024))} KB)
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemovePendingReportFile(idx)}
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus lampiran"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Modern Dropzone */}
                  {pendingReportFiles.length < 3 && (
                    <label className="group flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 transition hover:border-emerald-500 hover:bg-emerald-50/30">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 transition group-hover:bg-emerald-600 group-hover:text-white">
                        <Upload className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-emerald-900">
                          {pendingReportFiles.length === 0
                            ? 'Ambil Foto Kamera / Pilih Berkas Lampiran'
                            : `+ Tambah Berkas Lainnya (${pendingReportFiles.length}/3)`}
                        </p>
                        <p className="truncate text-[10.5px] text-slate-500">
                          JPG, PNG, atau PDF (maks. 3 file) • Foto HP otomatis dikompres &amp;
                          terenkripsi privat
                        </p>
                      </div>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          handleAddReportFiles(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* SUBMIT BUTTON */}
                <div className="pt-5">
                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 text-sm font-bold text-white shadow-md shadow-emerald-900/15 transition hover:from-emerald-800 hover:to-teal-800 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    {submittingReport
                      ? 'Mengirim Laporan & Mengunggah Lampiran...'
                      : `Kirim ${catCfg.shortLabel} Secara Privat`}
                  </button>
                </div>
              </form>
            </div>

            {/* RIGHT CARD: MODERN REPORT HISTORY */}
            <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-sm lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-900 px-5 py-3 text-white">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                    <ShieldCheck className="h-4 w-4 text-emerald-200" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold tracking-wide">
                      Riwayat Laporan &amp; Tanggapan Pengurus
                    </h2>
                    <p className="text-[10.5px] text-emerald-100/90">
                      Pantau tindak lanjut laporan dan aspirasi Anda secara privat
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-50 ring-1 ring-white/25">
                  {reports.length} Laporan
                </span>
              </div>

              <div className="p-5 sm:p-6">
                {reports.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 py-12 text-center">
                    <MessageSquareWarning className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm font-semibold text-slate-500">
                      Belum ada laporan atau aspirasi
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Laporan wajib lapor tamu, warga baru, maupun saran Anda akan tampil di sini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {reports.map((r) => {
                      const meta = REPORT_STATUS_META[r.status] || REPORT_STATUS_META.baru;
                      const currentStep = meta.step || 1;
                      const reportSteps = [
                        { num: 1, label: 'Diterima Sistem' },
                        { num: 2, label: 'Dibaca & Ditinjau' },
                        { num: 3, label: 'Selesai' },
                      ];
                      const isEditingFollowUp = followUpReportId === r.id;

                      return (
                        <div
                          key={r.id}
                          className="rounded-2xl border border-slate-200/90 bg-slate-50/40 p-4 transition hover:border-emerald-200 hover:bg-white"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="inline-flex rounded-md bg-teal-50 px-2 py-0.5 text-[10.5px] font-extrabold text-teal-800 ring-1 ring-teal-200/70">
                                {REPORT_TYPE_LABELS[r.report_type] || r.report_type}
                              </span>
                              <p className="mt-1.5 text-sm font-extrabold text-slate-900">
                                {r.subject}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                Dikirim {formatDate(r.created_at)}
                                {r.start_date ? ` • Periode: ${formatDate(r.start_date)}` : ''}
                                {r.end_date ? ` s.d. ${formatDate(r.end_date)}` : ''}
                              </p>
                            </div>
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                          </div>

                          {/* 3-Stage Progress Tracker */}
                          <div className="mt-3 grid grid-cols-3 gap-1.5">
                            {reportSteps.map((st) => {
                              const reached = currentStep >= st.num;
                              return (
                                <div key={st.num} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      reached ? 'bg-emerald-600' : 'bg-slate-200'
                                    }`}
                                  />
                                  <p
                                    className={`text-center text-[10px] font-bold ${
                                      reached ? 'text-emerald-800' : 'text-slate-400'
                                    }`}
                                  >
                                    {st.label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>

                          <p className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                            {r.details}
                          </p>

                          {/* Lampiran Laporan Saya */}
                          {Array.isArray(r.attachments) && r.attachments.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10.5px] font-bold text-slate-400">
                                Lampiran:
                              </span>
                              {r.attachments.map((att, idx) => (
                                <button
                                  key={att.path || idx}
                                  type="button"
                                  onClick={() => handleOpenMyReportAttachment(att.path)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-50"
                                >
                                  <Paperclip className="h-3 w-3 shrink-0 text-sky-600" />
                                  <span className="max-w-[160px] truncate">
                                    {att.label || `Lampiran ${idx + 1}`}
                                  </span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Official Response Card with Handler Role & Timestamp */}
                          {r.admin_response ? (
                            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-950">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <p className="font-extrabold text-emerald-900">
                                  Tanggapan{' '}
                                  {r.responded_by_role || 'Pengurus RT'}
                                  {r.responded_by_name ? ` (${r.responded_by_name})` : ''}
                                </p>
                                {r.responded_at && (
                                  <span className="text-[10px] font-semibold text-emerald-700/90">
                                    {formatDateTime(r.responded_at)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 whitespace-pre-line leading-relaxed">
                                {r.admin_response}
                              </p>
                            </div>
                          ) : (
                            <div className="mt-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-[11.5px] text-slate-600">
                              {meta.citizenHint}
                            </div>
                          )}

                          {/* Citizen Follow-Up Note Badge (if re-opened) */}
                          {r.citizen_feedback_status === 'perlu_tindak_lanjut' &&
                            r.citizen_feedback_note && (
                              <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11.5px] text-amber-950">
                                <p className="font-bold text-amber-900">
                                  Catatan Tindak Lanjut Anda:
                                </p>
                                <p className="mt-0.5">{r.citizen_feedback_note}</p>
                              </div>
                            )}

                          {/* Citizen Completion Confirmation (when status = selesai) */}
                          {r.citizen_feedback_status === 'sesuai' ? (
                            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-100/80 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                              <ThumbsUp className="h-3 w-3 text-emerald-700" />
                              Dikonfirmasi Anda: Terima Kasih / Sudah Sesuai
                            </div>
                          ) : (
                            r.status === 'selesai' && (
                              <div className="mt-3 space-y-2 border-t border-slate-200/70 pt-2.5">
                                <p className="text-[11px] font-semibold text-slate-500">
                                  Apakah laporan ini sudah tertangani dengan baik?
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={savingFeedbackId === r.id}
                                    onClick={() =>
                                      handleCitizenReportFeedback(r.id, 'sesuai')
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                                  >
                                    <ThumbsUp className="h-3.5 w-3.5" />
                                    Terima Kasih / Sudah Sesuai
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFollowUpReportId(isEditingFollowUp ? null : r.id);
                                      setFollowUpNote('');
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Perlu Tindak Lanjut Lagi
                                  </button>
                                </div>

                                {isEditingFollowUp && (
                                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                                    <input
                                      type="text"
                                      value={followUpNote}
                                      onChange={(e) => setFollowUpNote(e.target.value)}
                                      placeholder="Tuliskan singkat kondisi lapangan yang masih perlu ditangani..."
                                      className="h-9 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs focus:border-amber-500 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      disabled={savingFeedbackId === r.id}
                                      onClick={() =>
                                        handleCitizenReportFeedback(
                                          r.id,
                                          'perlu_tindak_lanjut',
                                          followUpNote
                                        )
                                      }
                                      className="h-9 rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
                                    >
                                      {savingFeedbackId === r.id ? 'Mengirim...' : 'Kirim Catatan'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Tambah / Edit Anggota Keluarga (Berlabel Jelas & Lega) */}
      {memberModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-4 text-white">
              <div>
                <h3 className="text-lg font-extrabold">
                  {editingMemberId ? 'Edit Data Anggota Keluarga' : 'Tambah Anggota Kartu Keluarga'}
                </h3>
                <p className="text-xs text-emerald-100">
                  Isi sesuai data resmi pada Kartu Keluarga (KK) rumah Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMemberModalOpen(false)}
                className="rounded-lg p-1 text-emerald-100 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="grid gap-4 p-6 text-xs sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Nama Lengkap (sesuai KK) *
                </label>
                <input
                  type="text"
                  required
                  value={memberForm.full_name}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, full_name: e.target.value })
                  }
                  placeholder="Contoh: Ajeng Arum Kusumasari"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  NIK (16 Digit — untuk aktivasi login)
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={memberForm.nik}
                  onChange={(e) =>
                    setMemberForm({
                      ...memberForm,
                      nik: e.target.value.replace(/\D/g, ''),
                    })
                  }
                  placeholder="367105..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Hubungan Dalam Keluarga *
                </label>
                <select
                  value={memberForm.relation}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, relation: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {FAMILY_RELATIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Jenis Kelamin *</label>
                <select
                  value={memberForm.gender}
                  onChange={(e) => setMemberForm({ ...memberForm, gender: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Tempat Lahir</label>
                <input
                  type="text"
                  value={memberForm.birth_place}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, birth_place: e.target.value })
                  }
                  placeholder="Contoh: Tangerang"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Tanggal Lahir</label>
                <input
                  type="date"
                  value={memberForm.birth_date}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, birth_date: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Agama</label>
                <select
                  value={memberForm.religion}
                  onChange={(e) => setMemberForm({ ...memberForm, religion: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {RELIGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Status Perkawinan</label>
                <select
                  value={memberForm.marital_status}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, marital_status: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {MARITAL_STATUSES.map((ms) => (
                    <option key={ms} value={ms}>
                      {ms}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Pendidikan Terakhir
                </label>
                <select
                  value={memberForm.education}
                  onChange={(e) => setMemberForm({ ...memberForm, education: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {EDUCATIONS.map((ed) => (
                    <option key={ed} value={ed}>
                      {ed}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Jenis Pekerjaan</label>
                <input
                  type="text"
                  value={memberForm.occupation}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, occupation: e.target.value })
                  }
                  placeholder="Contoh: Pegawai Swasta / PNS / Pelajar / IRT"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Golongan Darah</label>
                <select
                  value={memberForm.blood_type}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, blood_type: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Kewarganegaraan</label>
                <select
                  value={memberForm.citizenship}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, citizenship: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {CITIZENSHIPS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setMemberModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:from-emerald-700 hover:to-teal-800"
                >
                  {editingMemberId ? 'Simpan Perubahan' : 'Simpan Anggota KK'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Pembayaran IPL (dengan Unggah Foto Bukti Transfer/QRIS) */}
      {confirmingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              Konfirmasi Pembayaran IPL
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Periode <strong>{formatPeriodMonth(confirmingBill.period_month)}</strong> •
              Nominal <strong>{formatRupiah(confirmingBill.amount)}</strong>
            </p>

            <form onSubmit={handleConfirmPayment} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Metode Pembayaran
                </label>
                <select
                  value={payForm.payment_method}
                  onChange={(e) =>
                    setPayForm({ ...payForm, payment_method: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option>Transfer Bank</option>
                  <option>QRIS RT 003</option>
                  <option>Tunai ke Bendahara / Kolektor</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor Referensi / Catatan Transfer
                </label>
                <input
                  type="text"
                  value={payForm.payment_reference}
                  onChange={(e) =>
                    setPayForm({ ...payForm, payment_reference: e.target.value })
                  }
                  placeholder="Contoh: BCA a.n. Budi tgl 20/12 Ref #8821"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Foto / Screenshot Bukti Transfer atau Struk QRIS (Disarankan)
                </label>
                {payProofFile ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileImage className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span className="truncate font-semibold text-slate-800">
                        {payProofFile.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPayProofFile(null)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/30 px-3 py-3 text-xs font-bold text-emerald-800 hover:bg-emerald-50">
                    <Upload className="h-4 w-4 text-emerald-600" />
                    <span>Pilih Screenshot / Foto Bukti Bayar (JPG, PNG, PDF)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setPayProofFile(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
                <p className="mt-1 text-[10.5px] text-slate-400">
                  Otomatis dikompres &amp; disimpan privat (hanya dilihat Anda &amp; Bendahara RT).
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingBill(null);
                    setPayProofFile(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingPay}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submittingPay ? 'Mengunggah...' : 'Kirim ke Bendahara'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lightbox Perbesar QRIS Resmi RT 003 */}
      {qrisLightboxOpen && qrisSignedUrl && (
        <div
          onClick={() => setQrisLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-slate-900">QRIS Resmi Kas RT 003</p>
              <button
                type="button"
                onClick={() => setQrisLightboxOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={qrisSignedUrl}
              alt="QRIS Resmi RT 003 Diperbesar"
              className="mx-auto mt-3 max-h-[65vh] w-auto rounded-xl border border-slate-200 object-contain"
            />
            <p className="mt-2 text-xs font-bold text-slate-700">
              {paymentChannel?.qris_merchant_name || 'Kas RT 003 / RW 06 Taman Cipondoh Permai'}
            </p>
            <button
              type="button"
              onClick={async () => {
                try {
                  await downloadQrisImage(qrisSignedUrl, 'QRIS-Kas-RT003-RW06.png');
                  onNotify?.('Gambar QRIS berhasil disimpan ke perangkat Anda.', 'success');
                } catch (err) {
                  onNotify?.(err.message || 'Gagal menyimpan gambar QRIS.', 'error');
                }
              }}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Download className="h-4 w-4" />
              Simpan Gambar QRIS
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
