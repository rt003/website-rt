import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Home,
  Users,
  Upload,
  Download,
  FileSpreadsheet,
  KeyRound,
  Plus,
  Edit3,
  Trash2,
  Search,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  RefreshCw,
  Printer,
  ShieldCheck,
  UserPlus,
  X,
  MessageCircle,
  FileImage,
  ExternalLink,
  Filter,
  Award,
  Camera,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  OCCUPANCY_LABELS,
  defaultTariffForOccupancy,
  formatDate,
  formatPeriodMonth,
  formatRupiah,
  formatWhatsAppLink,
  getCurrentPeriodWib,
  getTodayDateWib,
} from '../utils/format';
import { useModalBehavior } from '../utils/useModalBehavior';
import ConfirmDialog from './ConfirmDialog';
import {
  BLOOD_TYPES,
  CITIZENSHIPS,
  DEMOGRAPHIC_FILTERS,
  EDUCATIONS,
  FAMILY_RELATIONS,
  IPL_PAYER_LABELS,
  MARITAL_STATUSES,
  MUTATION_TYPES,
  RELIGIONS,
  calculateMemberAge,
  computeMonthlyMutationSummary,
  downloadKkImportTemplate,
  exportBukuIndukCsv,
  exportPopulationRecapCsv,
  invokeResidentAuth,
  isEligibleForActivation,
  maskNik,
  matchesDemographicFilter,
  openKkDocument,
  parseKkCsvText,
  printPopulationRecapKelurahan,
  removeOfficialPhoto,
  uploadKkDocument,
  uploadOfficialPhoto,
} from '../utils/residents';

const EMPTY_HOUSE = {
  street_name: 'Jl. Gitar',
  block_number: '',
  kk_number: '',
  head_of_family: '',
  occupancy_status: 'tetap',
  phone: '',
  owner_same_as_resident: true,
  owner_household_id: '',
  owner_name: '',
  owner_phone: '',
  ipl_payer: 'penghuni',
  notes: '',
};

const EMPTY_MEMBER = {
  full_name: '',
  nik: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  religion: 'Islam',
  education: 'SLTA/Sederajat',
  occupation: '',
  blood_type: 'Tidak Tahu',
  marital_status: 'Belum Kawin',
  relation: 'Kepala Keluarga',
  citizenship: 'WNI',
  is_resident_ktp: true,
  status: 'aktif',
};

export default function ResidentsManager({
  user,
  perms,
  rtProfile,
  officials,
  households,
  profiles,
  onReloadAdmin,
  onRefreshPublic,
  onNotify,
}) {
  const [innerTab, setInnerTab] = useState('rumah');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [demoFilter, setDemoFilter] = useState('all');
  const [expandedHouseId, setExpandedHouseId] = useState(null);
  const [uploadingKkFor, setUploadingKkFor] = useState(null);

  const [allMembers, setAllMembers] = useState([]);
  const [mutations, setMutations] = useState([]);
  const [loadingExtra, setLoadingExtra] = useState(false);

  // Public Officials (Beranda) CRUD state
  const [editingOfficialId, setEditingOfficialId] = useState(null);
  const [officialPhotoFile, setOfficialPhotoFile] = useState(null);
  const [officialPhotoPreview, setOfficialPhotoPreview] = useState(null);
  const [savingOfficial, setSavingOfficial] = useState(false);
  const [uploadingOfficialPhotoId, setUploadingOfficialPhotoId] = useState(null);
  const [officialForm, setOfficialForm] = useState({
    position: '',
    full_name: '',
    house_address: '',
    phone: '',
    display_order: 1,
    period: '2026–2031',
  });

  // Add/Edit Household Modal
  const [houseModalOpen, setHouseModalOpen] = useState(false);
  const [editingHouseId, setEditingHouseId] = useState(null);
  const [houseForm, setHouseForm] = useState(EMPTY_HOUSE);

  // Add/Edit Family Member Modal
  const [memberModalHouse, setMemberModalHouse] = useState(null);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [memberForm, setMemberForm] = useState(EMPTY_MEMBER);

  // CSV Import state
  const csvInputRef = useRef(null);
  const [csvPreview, setCsvPreview] = useState(null);
  const [importing, setImporting] = useState(false);

  // Mutation state
  const [mutationPeriod, setMutationPeriod] = useState(getCurrentPeriodWib);
  const [mutationForm, setMutationForm] = useState({
    mutation_date: getTodayDateWib(),
    mutation_type: 'datang',
    full_name: '',
    gender: 'L',
    household_id: '',
    family_member_id: '',
    notes: '',
  });

  // Reset Password & Modern Confirm Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useModalBehavior(houseModalOpen, () => setHouseModalOpen(false));
  useModalBehavior(Boolean(memberModalHouse), () => setMemberModalHouse(null));
  useModalBehavior(Boolean(resetTarget), () => setResetTarget(null));

  const loadMembersAndMutations = useCallback(async () => {
    if (!perms.canManageHouseholds) return;
    setLoadingExtra(true);
    try {
      const [mRes, mutRes] = await Promise.all([
        supabase
          .from('family_members')
          .select('*')
          .order('created_at', { ascending: true }),
        supabase
          .from('population_mutations')
          .select('*')
          .order('mutation_date', { ascending: false }),
      ]);
      setAllMembers(mRes.data || []);
      setMutations(mutRes.data || []);
    } catch (err) {
      onNotify?.(err.message || 'Gagal memuat data anggota KK & mutasi.', 'error');
    } finally {
      setLoadingExtra(false);
    }
  }, [perms.canManageHouseholds, onNotify]);

  useEffect(() => {
    loadMembersAndMutations();
  }, [loadMembersAndMutations]);

  const membersByHouse = useMemo(() => {
    const map = new Map();
    for (const m of allMembers) {
      if (!map.has(m.household_id)) map.set(m.household_id, []);
      map.get(m.household_id).push(m);
    }
    return map;
  }, [allMembers]);

  const activatedNiks = useMemo(() => {
    return new Set(profiles.map((p) => p.nik).filter(Boolean));
  }, [profiles]);

  const activeStats = useMemo(() => {
    const activeMembers = allMembers.filter((m) => m.status === 'aktif');
    const male = activeMembers.filter((m) => m.gender === 'L').length;
    const female = activeMembers.filter((m) => m.gender === 'P').length;
    const occupiedKk = households.filter((h) => h.occupancy_status !== 'kosong').length;
    return { male, female, total: male + female, kk: occupiedKk };
  }, [allMembers, households]);

  const demoCounts = useMemo(() => {
    const counts = {};
    for (const f of DEMOGRAPHIC_FILTERS) {
      counts[f.id] = allMembers.filter((m) => matchesDemographicFilter(m, f.id)).length;
    }
    return counts;
  }, [allMembers]);

  const filteredDemoMembers = useMemo(
    () => allMembers.filter((m) => matchesDemographicFilter(m, demoFilter)),
    [allMembers, demoFilter]
  );

  const filteredHouseholds = useMemo(() => {
    const q = search.trim().toLowerCase();
    const houseIdsWithDemo =
      demoFilter === 'all'
        ? null
        : new Set(filteredDemoMembers.map((m) => m.household_id));

    return households.filter((h) => {
      if (statusFilter !== 'all' && h.occupancy_status !== statusFilter) return false;
      if (houseIdsWithDemo && !houseIdsWithDemo.has(h.id)) return false;
      if (!q) return true;
      const houseMems = membersByHouse.get(h.id) || [];
      const memberMatch = houseMems.some(
        (m) =>
          m.full_name.toLowerCase().includes(q) || (m.nik || '').includes(q)
      );
      return (
        h.house_code.toLowerCase().includes(q) ||
        h.head_of_family.toLowerCase().includes(q) ||
        (h.owner_name || '').toLowerCase().includes(q) ||
        (h.kk_number || '').includes(q) ||
        memberMatch
      );
    });
  }, [households, search, statusFilter, demoFilter, filteredDemoMembers, membersByHouse]);

  const houseById = useMemo(
    () => new Map(households.map((h) => [h.id, h])),
    [households]
  );

  // Open Household Modal
  const openAddHouse = () => {
    setEditingHouseId(null);
    setHouseForm(EMPTY_HOUSE);
    setHouseModalOpen(true);
  };

  const openEditHouse = (h) => {
    const sameAsResident =
      !h.owner_household_id &&
      (!h.owner_name || h.owner_name.toLowerCase() === h.head_of_family.toLowerCase());
    setEditingHouseId(h.id);
    setHouseForm({
      street_name: h.street_name || 'Jl. Gitar',
      block_number: h.block_number || '',
      kk_number: h.kk_number || '',
      head_of_family: h.head_of_family || '',
      occupancy_status: h.occupancy_status || 'tetap',
      phone: h.phone || '',
      owner_same_as_resident: sameAsResident,
      owner_household_id: h.owner_household_id || '',
      owner_name: h.owner_name || '',
      owner_phone: h.owner_phone || '',
      ipl_payer: h.ipl_payer || 'penghuni',
      notes: h.notes || '',
    });
    setHouseModalOpen(true);
  };

  const handleSaveHousehold = async (e) => {
    e.preventDefault();
    try {
      const code = `${houseForm.street_name.trim()} ${houseForm.block_number.trim()}`.trim();
      if (!houseForm.block_number.trim() || !houseForm.head_of_family.trim()) {
        throw new Error('Blok/Nomor dan Nama Kepala Keluarga wajib diisi.');
      }

      const linkedOwnerHouse = houseForm.owner_household_id
        ? houseById.get(houseForm.owner_household_id)
        : null;

      const ownerName = houseForm.owner_same_as_resident
        ? houseForm.head_of_family.trim()
        : linkedOwnerHouse
        ? `${linkedOwnerHouse.head_of_family} (${linkedOwnerHouse.house_code})`
        : houseForm.owner_name.trim() || houseForm.head_of_family.trim();

      const ownerPhone = houseForm.owner_same_as_resident
        ? houseForm.phone.trim() || null
        : linkedOwnerHouse
        ? linkedOwnerHouse.phone || houseForm.owner_phone.trim() || null
        : houseForm.owner_phone.trim() || null;

      const payload = {
        house_code: code,
        street_name: houseForm.street_name.trim(),
        block_number: houseForm.block_number.trim(),
        kk_number: houseForm.kk_number.replace(/\D/g, '') || null,
        head_of_family: houseForm.head_of_family.trim(),
        occupancy_status: houseForm.occupancy_status,
        monthly_ipl_tariff: defaultTariffForOccupancy(houseForm.occupancy_status),
        phone: houseForm.phone.trim() || null,
        owner_name: ownerName,
        owner_phone: ownerPhone,
        owner_household_id: houseForm.owner_same_as_resident
          ? null
          : houseForm.owner_household_id || null,
        ipl_payer: houseForm.owner_same_as_resident ? 'penghuni' : houseForm.ipl_payer,
        notes: houseForm.notes.trim() || null,
      };

      if (editingHouseId) {
        const { error } = await supabase
          .from('households')
          .update(payload)
          .eq('id', editingHouseId);
        if (error) throw error;
        onNotify?.(`Data unit rumah ${code} berhasil diperbarui.`, 'success');
      } else {
        const { error } = await supabase.from('households').insert(payload);
        if (error) throw error;
        onNotify?.(`Unit rumah ${code} berhasil ditambahkan.`, 'success');
      }

      setHouseModalOpen(false);
      await onReloadAdmin?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan data unit rumah.', 'error');
    }
  };

  const handleDeleteHousehold = (h) => {
    setConfirmModal({
      title: `Hapus Unit Rumah ${h.house_code}?`,
      message: `Data unit rumah ${h.house_code} (${h.head_of_family}) akan dihapus dari sistem RT 003.`,
      warningText:
        'Seluruh daftar anggota Kartu Keluarga yang tertaut pada unit rumah ini juga akan ikut terhapus secara otomatis.',
      confirmLabel: 'Ya, Hapus Rumah & KK',
      action: async () => {
        const { error } = await supabase.from('households').delete().eq('id', h.id);
        if (error) throw error;
        onNotify?.(`Unit rumah ${h.house_code} dihapus.`, 'success');
        await Promise.all([onReloadAdmin?.(), loadMembersAndMutations()]);
      },
    });
  };

  const handleUpdateHouseholdTariff = async (householdId, occupancyStatus) => {
    try {
      const { error } = await supabase
        .from('households')
        .update({
          occupancy_status: occupancyStatus,
          monthly_ipl_tariff: defaultTariffForOccupancy(occupancyStatus),
        })
        .eq('id', householdId);
      if (error) throw error;
      onNotify?.('Status hunian & tarif IPL diperbarui.', 'success');
      await onReloadAdmin?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal mengubah tarif IPL.', 'error');
    }
  };

  // Family Member CRUD
  const openAddMember = (house) => {
    setMemberModalHouse(house);
    setEditingMemberId(null);
    setMemberForm({
      ...EMPTY_MEMBER,
      relation: (membersByHouse.get(house.id)?.length || 0) === 0 ? 'Kepala Keluarga' : 'Istri',
      is_resident_ktp: house.occupancy_status === 'tetap',
    });
  };

  const openEditMember = (house, m) => {
    setMemberModalHouse(house);
    setEditingMemberId(m.id);
    setMemberForm({
      full_name: m.full_name || '',
      nik: m.nik || '',
      gender: m.gender || 'L',
      birth_place: m.birth_place || '',
      birth_date: m.birth_date || '',
      religion: m.religion || 'Islam',
      education: m.education || 'SLTA/Sederajat',
      occupation: m.occupation || '',
      blood_type: m.blood_type || 'Tidak Tahu',
      marital_status: m.marital_status || 'Belum Kawin',
      relation: m.relation || 'Anggota',
      citizenship: m.citizenship || 'WNI',
      is_resident_ktp: m.is_resident_ktp ?? true,
      status: m.status || 'aktif',
    });
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    if (!memberModalHouse) return;
    try {
      const cleanNik = memberForm.nik.replace(/\D/g, '');
      if (cleanNik && cleanNik.length !== 16) {
        throw new Error('NIK harus tepat 16 digit angka (atau kosongkan sementara).');
      }
      const payload = {
        household_id: memberModalHouse.id,
        full_name: memberForm.full_name.trim(),
        nik: cleanNik || null,
        gender: memberForm.gender,
        birth_place: memberForm.birth_place.trim() || null,
        birth_date: memberForm.birth_date || null,
        religion: memberForm.religion,
        education: memberForm.education,
        occupation: memberForm.occupation.trim() || null,
        blood_type: memberForm.blood_type,
        marital_status: memberForm.marital_status,
        relation: memberForm.relation,
        citizenship: memberForm.citizenship,
        is_resident_ktp: Boolean(memberForm.is_resident_ktp),
        status: memberForm.status,
      };

      if (editingMemberId) {
        const { error } = await supabase
          .from('family_members')
          .update(payload)
          .eq('id', editingMemberId);
        if (error) throw error;
        onNotify?.(`Data KK ${payload.full_name} berhasil diperbarui.`, 'success');
      } else {
        const { error } = await supabase.from('family_members').insert(payload);
        if (error) throw error;
        onNotify?.(`Anggota KK ${payload.full_name} berhasil ditambahkan.`, 'success');
      }

      setMemberModalHouse(null);
      await loadMembersAndMutations();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan data anggota KK.', 'error');
    }
  };

  const handleDeleteMember = (m) => {
    setConfirmModal({
      title: `Hapus Anggota KK?`,
      message: `Hapus ${m.full_name} dari daftar anggota Kartu Keluarga? Statistik kependudukan Beranda akan otomatis disesuaikan.`,
      confirmLabel: 'Ya, Hapus Anggota',
      action: async () => {
        const { error } = await supabase.from('family_members').delete().eq('id', m.id);
        if (error) throw error;
        onNotify?.(`${m.full_name} dihapus dari data KK.`, 'success');
        await Promise.all([loadMembersAndMutations(), onRefreshPublic?.()]);
      },
    });
  };

  // CSV Import Handlers
  const handleCsvFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseKkCsvText(text);
      setCsvPreview({ ...parsed, fileName: file.name });
    } catch (err) {
      setCsvPreview(null);
      onNotify?.(err.message || 'Gagal membaca file CSV.', 'error');
    }
  };

  const handleExecuteCsvImport = async () => {
    if (!csvPreview) return;
    setImporting(true);
    try {
      // 1. Upsert households
      const houseRows = csvPreview.households.map((h) => ({
        ...h,
        monthly_ipl_tariff: defaultTariffForOccupancy(h.occupancy_status),
      }));
      const { error: hErr } = await supabase
        .from('households')
        .upsert(houseRows, { onConflict: 'house_code' });
      if (hErr) throw hErr;

      // 2. Fetch fresh household IDs
      const { data: freshHouses, error: fhErr } = await supabase
        .from('households')
        .select('id, house_code');
      if (fhErr) throw fhErr;
      const codeToId = new Map((freshHouses || []).map((h) => [h.house_code, h.id]));

      // 3. Upsert members (by NIK when present, else insert)
      let importedCount = 0;
      for (const m of csvPreview.members) {
        const hid = codeToId.get(m.house_code);
        if (!hid) continue;
        const { house_code: _omit, ...memberData } = m;
        const row = { ...memberData, household_id: hid };

        if (row.nik) {
          const { data: existing } = await supabase
            .from('family_members')
            .select('id')
            .eq('nik', row.nik)
            .maybeSingle();
          if (existing) {
            const { error } = await supabase
              .from('family_members')
              .update(row)
              .eq('id', existing.id);
            if (error) throw error;
          } else {
            const { error } = await supabase.from('family_members').insert(row);
            if (error) throw error;
          }
        } else {
          const { error } = await supabase.from('family_members').insert(row);
          if (error) throw error;
        }
        importedCount += 1;
      }

      setCsvPreview(null);
      if (csvInputRef.current) csvInputRef.current.value = '';
      onNotify?.(
        `Impor sukses: ${houseRows.length} unit rumah & ${importedCount} data anggota KK tersimpan.`,
        'success'
      );
      await Promise.all([onReloadAdmin?.(), loadMembersAndMutations()]);
      setInnerTab('rumah');
    } catch (err) {
      onNotify?.(err.message || 'Gagal mengimpor CSV KK.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleUploadKkDoc = async (house, file) => {
    if (!file) return;
    setUploadingKkFor(house.id);
    try {
      const path = await uploadKkDocument(file, house.id);
      const { error } = await supabase
        .from('households')
        .update({ kk_document_path: path })
        .eq('id', house.id);
      if (error) throw error;
      onNotify?.(`Arsip digital KK untuk ${house.house_code} berhasil diunggah.`, 'success');
      await onReloadAdmin?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal mengunggah arsip KK.', 'error');
    } finally {
      setUploadingKkFor(null);
    }
  };

  const handleOpenKkDoc = async (path) => {
    try {
      await openKkDocument(path);
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuka arsip KK.', 'error');
    }
  };

  // Public Officials (Beranda) CRUD + Formal Portrait Upload
  const clearPendingOfficialPhoto = () => {
    if (officialPhotoPreview && officialPhotoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(officialPhotoPreview);
    }
    setOfficialPhotoFile(null);
    setOfficialPhotoPreview(null);
  };

  const handlePickOfficialFormPhoto = (file) => {
    if (!file) return;
    if (officialPhotoPreview && officialPhotoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(officialPhotoPreview);
    }
    setOfficialPhotoFile(file);
    setOfficialPhotoPreview(URL.createObjectURL(file));
  };

  const handleSaveOfficial = async (e) => {
    e.preventDefault();
    setSavingOfficial(true);
    let uploadedPhoto = null;
    try {
      const existingOff = editingOfficialId
        ? (officials || []).find((o) => o.id === editingOfficialId)
        : null;

      if (officialPhotoFile) {
        uploadedPhoto = await uploadOfficialPhoto(
          officialPhotoFile,
          editingOfficialId || officialForm.position
        );
      }

      const payload = {
        position: officialForm.position.trim(),
        full_name: officialForm.full_name.trim(),
        house_address: officialForm.house_address.trim(),
        phone: officialForm.phone.trim() || null,
        display_order: Number(officialForm.display_order) || 1,
        period: officialForm.period.trim() || '2026–2031',
        is_active: true,
      };
      if (uploadedPhoto) {
        payload.photo_path = uploadedPhoto.photoPath;
        payload.photo_url = uploadedPhoto.photoUrl;
      }

      if (editingOfficialId) {
        const { error } = await supabase
          .from('officials')
          .update(payload)
          .eq('id', editingOfficialId);
        if (error) throw error;
        if (uploadedPhoto && existingOff?.photo_path) {
          await removeOfficialPhoto(existingOff.photo_path).catch(() => {});
        }
        onNotify?.('Data & foto pengurus publik Beranda berhasil diperbarui.', 'success');
      } else {
        const { error } = await supabase.from('officials').insert(payload);
        if (error) throw error;
        onNotify?.('Pengurus baru berhasil ditambahkan ke Beranda.', 'success');
      }
      setEditingOfficialId(null);
      clearPendingOfficialPhoto();
      setOfficialForm({
        position: '',
        full_name: '',
        house_address: '',
        phone: '',
        display_order: (officials?.length || 0) + 1,
        period: '2026–2031',
      });
      await onRefreshPublic?.();
    } catch (err) {
      if (uploadedPhoto?.photoPath) {
        await removeOfficialPhoto(uploadedPhoto.photoPath).catch(() => {});
      }
      onNotify?.(err.message || 'Gagal menyimpan susunan pengurus.', 'error');
    } finally {
      setSavingOfficial(false);
    }
  };

  const handleQuickUploadOfficialPhoto = async (off, file) => {
    if (!off || !file) return;
    setUploadingOfficialPhotoId(off.id);
    let uploaded = null;
    try {
      uploaded = await uploadOfficialPhoto(file, off.id);
      const { error } = await supabase
        .from('officials')
        .update({
          photo_path: uploaded.photoPath,
          photo_url: uploaded.photoUrl,
        })
        .eq('id', off.id);
      if (error) throw error;
      if (off.photo_path && off.photo_path !== uploaded.photoPath) {
        await removeOfficialPhoto(off.photo_path).catch(() => {});
      }
      onNotify?.(`Foto formal ${off.full_name} berhasil diperbarui di Beranda!`, 'success');
      await onRefreshPublic?.();
    } catch (err) {
      if (uploaded?.photoPath) {
        await removeOfficialPhoto(uploaded.photoPath).catch(() => {});
      }
      onNotify?.(err.message || 'Gagal mengunggah foto pengurus.', 'error');
    } finally {
      setUploadingOfficialPhotoId(null);
    }
  };

  const handleRemoveOfficialPhotoConfirm = (off) => {
    if (!off?.photo_url) return;
    setConfirmModal({
      title: `Hapus Foto Formal ${off.full_name}?`,
      message: `Foto formal ${off.full_name} (${off.position}) akan dilepas dan diganti bingkai siluet resmi sementara di Beranda.`,
      confirmLabel: 'Ya, Hapus Foto',
      action: async () => {
        const oldPath = off.photo_path;
        const { error } = await supabase
          .from('officials')
          .update({ photo_path: null, photo_url: null })
          .eq('id', off.id);
        if (error) throw error;
        if (oldPath) {
          await removeOfficialPhoto(oldPath).catch(() => {});
        }
        onNotify?.(`Foto ${off.full_name} dihapus.`, 'success');
        await onRefreshPublic?.();
      },
    });
  };

  const handleDeleteOfficial = (off) => {
    setConfirmModal({
      title: 'Hapus dari Susunan Pengurus?',
      message: `Hapus ${off.full_name} (${off.position}) dari tampilan Susunan Pengurus di halaman Beranda Publik?`,
      confirmLabel: 'Ya, Hapus Pengurus',
      action: async () => {
        const { error } = await supabase.from('officials').delete().eq('id', off.id);
        if (error) throw error;
        if (off.photo_path) {
          await removeOfficialPhoto(off.photo_path).catch(() => {});
        }
        onNotify?.('Pengurus dihapus dari daftar publik.', 'success');
        await onRefreshPublic?.();
      },
    });
  };

  // Mutation & Sync to Beranda
  const handleAddMutation = async (e) => {
    e.preventDefault();
    try {
      const h = mutationForm.household_id ? houseById.get(mutationForm.household_id) : null;
      const { error } = await supabase.from('population_mutations').insert({
        mutation_date: mutationForm.mutation_date,
        period_month: mutationForm.mutation_date.slice(0, 7),
        mutation_type: mutationForm.mutation_type,
        full_name: mutationForm.full_name.trim(),
        gender: mutationForm.gender,
        household_id: h?.id || null,
        family_member_id: mutationForm.family_member_id || null,
        house_code: h?.house_code || null,
        notes: mutationForm.notes.trim() || null,
        created_by: user.id,
      });
      if (error) throw error;
      const autoSynced =
        mutationForm.family_member_id &&
        (mutationForm.mutation_type === 'mati' || mutationForm.mutation_type === 'pindah');
      setMutationForm({
        mutation_date: getTodayDateWib(),
        mutation_type: 'datang',
        full_name: '',
        gender: 'L',
        household_id: '',
        family_member_id: '',
        notes: '',
      });
      onNotify?.(
        autoSynced
          ? 'Mutasi dicatat & status anggota di Data KK otomatis diperbarui!'
          : 'Data mutasi penduduk berhasil dicatat.',
        'success'
      );
      await loadMembersAndMutations();
    } catch (err) {
      onNotify?.(err.message || 'Gagal mencatat mutasi penduduk.', 'error');
    }
  };

  const handleDeleteMutation = async (id) => {
    try {
      const { error } = await supabase.from('population_mutations').delete().eq('id', id);
      if (error) throw error;
      onNotify?.('Catatan mutasi dihapus.', 'success');
      await loadMembersAndMutations();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menghapus mutasi.', 'error');
    }
  };

  const handleSyncStatsToBeranda = async () => {
    try {
      const periodText = formatPeriodMonth(getCurrentPeriodWib());
      const { error } = await supabase
        .from('rt_profile')
        .update({
          total_kk: activeStats.kk,
          total_male: activeStats.male,
          total_female: activeStats.female,
          stats_period: periodText,
        })
        .eq('id', 1);
      if (error) throw error;
      await onRefreshPublic?.();
      onNotify?.(
        `Statistik Beranda diperbarui otomatis: ${activeStats.kk} KK, ${activeStats.male} L, ${activeStats.female} P (${periodText}).`,
        'success'
      );
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyinkronkan statistik Beranda.', 'error');
    }
  };

  // Profile & Password Reset
  const handleUpdateProfileAdmin = async (targetProfileId, updates) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', targetProfileId);
      if (error) throw error;
      onNotify?.('Pengaturan akun & jabatan berhasil diperbarui.', 'success');
      await onReloadAdmin?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal memperbarui akun.', 'error');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    try {
      if (newResetPassword.length < 6) {
        throw new Error('Kata sandi baru minimal 6 karakter.');
      }
      const { data: sessData } = await supabase.auth.getSession();
      const token = sessData?.session?.access_token;
      await invokeResidentAuth(
        {
          action: 'reset_password',
          target_user_id: resetTarget.id,
          new_password: newResetPassword,
        },
        token
      );
      onNotify?.(
        `Kata sandi akun ${resetTarget.full_name} berhasil direset.`,
        'success'
      );
      setResetTarget(null);
      setNewResetPassword('');
    } catch (err) {
      onNotify?.(err.message || 'Gagal mereset kata sandi.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const periodMutations = useMemo(
    () => mutations.filter((m) => m.period_month === mutationPeriod),
    [mutations, mutationPeriod]
  );

  const mutationRecap = useMemo(
    () =>
      computeMonthlyMutationSummary(
        periodMutations,
        activeStats.total > 0 ? activeStats.male : rtProfile?.total_male || 54,
        activeStats.total > 0 ? activeStats.female : rtProfile?.total_female || 65,
        activeStats.kk > 0 ? activeStats.kk : rtProfile?.total_kk || 43
      ),
    [periodMutations, activeStats, rtProfile]
  );

  return (
    <div className="space-y-6">
      {/* Segmented Sub-navigation Bar inside Warga & Jabatan */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1">
          <button
            type="button"
            onClick={() => setInnerTab('rumah')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              innerTab === 'rumah'
                ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                : 'text-slate-600 hover:text-emerald-800'
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span>Unit Rumah & KK</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                innerTab === 'rumah'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200/80 text-slate-600'
              }`}
            >
              {households.length}
            </span>
          </button>

          {perms.canManageHouseholds && (
            <>
              <button
                type="button"
                onClick={() => setInnerTab('impor')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  innerTab === 'impor'
                    ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                    : 'text-slate-600 hover:text-emerald-800'
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Impor Excel KK</span>
              </button>

              <button
                type="button"
                onClick={() => setInnerTab('mutasi')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  innerTab === 'mutasi'
                    ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                    : 'text-slate-600 hover:text-emerald-800'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Mutasi & Rekap</span>
              </button>
            </>
          )}

          {perms.canManageAccounts && (
            <button
              type="button"
              onClick={() => setInnerTab('akun')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                innerTab === 'akun'
                  ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                  : 'text-slate-600 hover:text-emerald-800'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Akun & Jabatan</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  innerTab === 'akun'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {profiles.length}
              </span>
            </button>
          )}
        </div>

        {perms.canManageHouseholds && innerTab === 'rumah' && (
          <button
            type="button"
            onClick={openAddHouse}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:from-emerald-700 hover:to-teal-800"
          >
            <Plus className="h-4 w-4" />
            Tambah Unit Rumah / KK
          </button>
        )}
      </div>

      {/* ===================================================================
          INNER TAB 1: UNIT RUMAH & DATA KK LENGKAP
          =================================================================== */}
      {innerTab === 'rumah' && (
        <div className="space-y-4">
          {/* Search, Status Filter, Demographic Filter & Buku Induk Export */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari alamat/blok, nama warga, NIK, pemilik, atau Nomor KK..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
              >
                <option value="all">Semua Status Hunian</option>
                {Object.entries(OCCUPANCY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              {perms.canManageHouseholds && (
                <button
                  type="button"
                  onClick={() => {
                    const fObj = DEMOGRAPHIC_FILTERS.find((f) => f.id === demoFilter);
                    exportBukuIndukCsv(
                      households,
                      demoFilter === 'all' ? allMembers : filteredDemoMembers,
                      fObj?.label || 'Semua'
                    );
                    onNotify?.('Buku Induk Penduduk (Excel CSV) berhasil diunduh.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Buku Induk (Excel)
                </button>
              )}
            </div>

            {perms.canManageHouseholds && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                  <Filter className="h-3.5 w-3.5" />
                  Demografi:
                </span>
                {DEMOGRAPHIC_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDemoFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      demoFilter === f.id
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                    }`}
                  >
                    {f.label}{' '}
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] ${
                        demoFilter === f.id ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                      }`}
                    >
                      {demoCounts[f.id] ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {loadingExtra && (
            <p className="text-center text-xs text-slate-400">Memuat data anggota KK...</p>
          )}

          {/* Household Cards */}
          <div className="space-y-3">
            {filteredHouseholds.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada unit rumah yang cocok. Tambahkan unit rumah baru atau impor dari
                template Excel CSV.
              </div>
            ) : (
              filteredHouseholds.map((h) => {
                const houseMembers = membersByHouse.get(h.id) || [];
                const activeCount = houseMembers.filter((m) => m.status === 'aktif').length;
                const isExpanded = expandedHouseId === h.id;
                const linkedOwnerHouse = h.owner_household_id
                  ? houseById.get(h.owner_household_id)
                  : null;
                const isRented = h.occupancy_status === 'tidak_tetap';
                const waResident = formatWhatsAppLink(h.phone);
                const waOwner = formatWhatsAppLink(linkedOwnerHouse?.phone || h.owner_phone);

                return (
                  <div
                    key={h.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
                      <div className="min-w-[220px] flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-slate-900">
                            {h.house_code}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              isRented
                                ? 'bg-amber-100 text-amber-800'
                                : h.occupancy_status === 'kosong'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {OCCUPANCY_LABELS[h.occupancy_status]}
                          </span>
                          {perms.canManageHouseholds && (
                            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                              {activeCount} Anggota KK
                            </span>
                          )}
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700">
                          <span>
                            Kepala Keluarga / Penghuni: <strong>{h.head_of_family}</strong>
                          </span>
                          {h.kk_number && perms.canManageHouseholds && (
                            <span className="font-mono text-[11px] text-slate-500">
                              • No. KK: {h.kk_number}
                            </span>
                          )}
                          {waResident && (
                            <a
                              href={waResident}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white"
                            >
                              <MessageCircle className="h-3 w-3" />
                              WA Penghuni
                            </a>
                          )}
                        </p>
                        {(isRented || h.owner_household_id || (h.owner_name && h.owner_name !== h.head_of_family)) && (
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-amber-800">
                            <span>
                              Pemilik Rumah:{' '}
                              <strong>
                                {linkedOwnerHouse
                                  ? `${linkedOwnerHouse.head_of_family} (Warga RT 003 — ${linkedOwnerHouse.house_code})`
                                  : h.owner_name || '-'}
                              </strong>
                            </span>
                            <span>
                              • Penanggung IPL:{' '}
                              <strong>{IPL_PAYER_LABELS[h.ipl_payer] || 'Penghuni'}</strong>
                            </span>
                            {waOwner && waOwner !== waResident && (
                              <a
                                href={waOwner}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-600 hover:text-white"
                              >
                                <MessageCircle className="h-3 w-3" />
                                WA Pemilik
                              </a>
                            )}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={h.occupancy_status}
                          onChange={(e) =>
                            handleUpdateHouseholdTariff(h.id, e.target.value)
                          }
                          className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold"
                          title="Ubah Status Hunian & Tarif IPL"
                        >
                          {Object.entries(OCCUPANCY_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v} ({formatRupiah(defaultTariffForOccupancy(k))})
                            </option>
                          ))}
                        </select>

                        {perms.canManageHouseholds && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditHouse(h)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                              title="Edit Data Rumah / Pemilik"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHousehold(h)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus Unit Rumah"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedHouseId(isExpanded ? null : h.id)
                              }
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              <Users className="h-3.5 w-3.5" />
                              <span>Detail KK</span>
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Expanded KK Members Section (Ketua RT, Sekretaris, Admin Sistem) */}
                    {isExpanded && perms.canManageHouseholds && (
                      <div className="border-t border-slate-100 bg-slate-50/70 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                              Susunan Anggota Kartu Keluarga — {h.house_code}
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              Anggota berusia ≥17 th atau sudah menikah dengan NIK 16 digit +
                              Tanggal Lahir dapat langsung melakukan aktivasi login mandiri.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {h.kk_document_path && (
                              <button
                                type="button"
                                onClick={() => handleOpenKkDoc(h.kk_document_path)}
                                className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100"
                              >
                                <FileImage className="h-3.5 w-3.5" />
                                Lihat Scan KK
                                <ExternalLink className="h-3 w-3" />
                              </button>
                            )}
                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800">
                              <Upload className="h-3.5 w-3.5" />
                              <span>
                                {uploadingKkFor === h.id
                                  ? 'Mengunggah...'
                                  : h.kk_document_path
                                  ? 'Ganti Scan KK'
                                  : 'Unggah Scan KK'}
                              </span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadKkDoc(h, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => openAddMember(h)}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Tambah Anggota KK
                            </button>
                          </div>
                        </div>

                        {houseMembers.length === 0 ? (
                          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-400">
                            Belum ada anggota KK yang diinput untuk rumah ini.
                          </p>
                        ) : (
                          <>
                            {/* Mobile Member Cards (< md) */}
                            <div className="mt-3 space-y-2.5 md:hidden">
                              {houseMembers
                                .filter((m) =>
                                  demoFilter === 'all'
                                    ? true
                                    : matchesDemographicFilter(m, demoFilter)
                                )
                                .map((m) => {
                                  const isActiveAccount = m.nik && activatedNiks.has(m.nik);
                                  const eligible = isEligibleForActivation(m);
                                  const age = calculateMemberAge(m.birth_date, m.birth_year);
                                  return (
                                    <div
                                      key={m.id}
                                      className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-2xs"
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <p className="font-extrabold text-slate-900">
                                            {m.full_name}
                                          </p>
                                          <p className="text-[11px] text-emerald-700 font-semibold">
                                            {m.relation} • {m.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                                            {age !== null ? ` (${age} th)` : ''}
                                          </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => openEditMember(h, m)}
                                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                                            title="Edit"
                                          >
                                            <Edit3 className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteMember(m)}
                                            className="rounded-lg border border-slate-200 p-1.5 text-rose-500"
                                            title="Hapus"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                      <p className="mt-2 font-mono text-[11px] text-slate-600">
                                        NIK: {m.nik || 'Belum diisi'}
                                      </p>
                                      <p className="mt-1 text-[11px] text-slate-500">
                                        {m.birth_place || '-'},{' '}
                                        {m.birth_date ? formatDate(m.birth_date) : m.birth_year || '-'} •{' '}
                                        {m.marital_status || '-'} • {m.occupation || '-'}
                                      </p>
                                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                          {m.is_resident_ktp ? 'KTP RT 003' : 'KTP Luar'}
                                        </span>
                                        {isActiveAccount ? (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                            <CheckCircle2 className="h-3 w-3" />
                                            Akun Aktif
                                          </span>
                                        ) : eligible ? (
                                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                                            Siap Aktivasi NIK
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>

                            {/* Desktop & Tablet Member Table (>= md) */}
                            <div className="mt-3 hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block">
                            <table className="w-full min-w-[820px] text-left text-xs">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                                  <th className="px-3 py-2">Nama & Hubungan</th>
                                  <th className="px-3 py-2">NIK</th>
                                  <th className="px-3 py-2">L/P & TTL</th>
                                  <th className="px-3 py-2">Agama / Pend / Kerja</th>
                                  <th className="px-3 py-2">Status Kawin & KTP</th>
                                  <th className="px-3 py-2">Status Akun</th>
                                  <th className="px-3 py-2 text-right">Aksi</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {houseMembers
                                  .filter((m) =>
                                    demoFilter === 'all'
                                      ? true
                                      : matchesDemographicFilter(m, demoFilter)
                                  )
                                  .map((m) => {
                                  const isActiveAccount = m.nik && activatedNiks.has(m.nik);
                                  const eligible = isEligibleForActivation(m);
                                  const age = calculateMemberAge(m.birth_date, m.birth_year);
                                  return (
                                    <tr key={m.id}>
                                      <td className="px-3 py-2.5">
                                        <p className="font-bold text-slate-900">{m.full_name}</p>
                                        <p className="text-[11px] text-slate-500">
                                          {m.relation} • {m.citizenship || 'WNI'}
                                        </p>
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-slate-700">
                                        {m.nik || <span className="text-rose-500">Belum diisi</span>}
                                      </td>
                                      <td className="px-3 py-2.5 text-[11px] text-slate-700">
                                        <p className="font-semibold">
                                          {m.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                                          {age !== null ? ` (${age} th)` : ''}
                                        </p>
                                        <p className="text-slate-500">
                                          {m.birth_place || '-'},{' '}
                                          {m.birth_date ? formatDate(m.birth_date) : m.birth_year || '-'}
                                        </p>
                                      </td>
                                      <td className="px-3 py-2.5 text-[11px] text-slate-600">
                                        <p>
                                          {m.religion || '-'} • Gol. {m.blood_type || '-'}
                                        </p>
                                        <p className="truncate max-w-[180px]">
                                          {m.education || '-'} / {m.occupation || '-'}
                                        </p>
                                      </td>
                                      <td className="px-3 py-2.5 text-[11px]">
                                        <p className="font-semibold text-slate-700">
                                          {m.marital_status || '-'}
                                        </p>
                                        <p className="text-slate-500">
                                          {m.is_resident_ktp ? 'KTP RT 003' : 'KTP Luar'} •{' '}
                                          {m.status}
                                        </p>
                                      </td>
                                      <td className="px-3 py-2.5">
                                        {isActiveAccount ? (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                            <CheckCircle2 className="h-3 w-3" />
                                            Akun Aktif
                                          </span>
                                        ) : eligible ? (
                                          <span className="inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                                            Siap Aktivasi NIK
                                          </span>
                                        ) : (
                                          <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                            Belum Memenuhi / Anak
                                          </span>
                                        )}
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                                        <button
                                          type="button"
                                          onClick={() => openEditMember(h, m)}
                                          className="rounded-lg p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                                          title="Edit Anggota"
                                        >
                                          <Edit3 className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteMember(m)}
                                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                          title="Hapus Anggota"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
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
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          INNER TAB 2: IMPOR MASSAL EXCEL (CSV) DATA KK
          =================================================================== */}
      {innerTab === 'impor' && perms.canManageHouseholds && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Impor Massal Data Rumah & Kartu Keluarga dari Excel (CSV)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Isi seluruh data 43 KK & 119+ warga di Microsoft Excel menggunakan template resmi
              di bawah ini, simpan sebagai <strong>CSV (Comma delimited)</strong>, lalu unggah
              untuk memasukkan seluruh rumah dan anggota KK sekaligus.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
              <p className="text-xs font-extrabold uppercase text-emerald-800">
                Langkah 1 — Unduh Template Excel (CSV)
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Template sudah dilengkapi 21 kolom resmi Kartu Keluarga (termasuk contoh rumah
                Warga Tetap & rumah Kontrak beserta Pemilik Rumah). Format tanggal lahir boleh{' '}
                <code>YYYY-MM-DD</code> atau <code>DD/MM/YYYY</code>.
              </p>
              <button
                type="button"
                onClick={downloadKkImportTemplate}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <Download className="h-4 w-4" />
                Unduh Template-Impor-KK-RT003.csv
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <p className="text-xs font-extrabold uppercase text-slate-700">
                Langkah 2 — Unggah File CSV yang Sudah Diisi
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Mendukung pemisah koma (<code>,</code>) maupun titik koma (<code>;</code>) dari
                Microsoft Excel Indonesia. Data dengan NIK yang sama akan otomatis diperbarui
                (tidak duplikat).
              </p>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="mt-4 w-full rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-teal-100 file:px-3 file:py-1 file:text-xs file:font-bold file:text-teal-800"
              />
            </div>
          </div>

          {csvPreview && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-teal-950">
                    Pratinjau Impor: {csvPreview.fileName}
                  </h3>
                  <p className="text-xs text-teal-800">
                    Terbaca <strong>{csvPreview.households.length} unit rumah</strong> dan{' '}
                    <strong>{csvPreview.members.length} anggota KK</strong> siap disimpan ke
                    Supabase.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleExecuteCsvImport}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" />
                  {importing ? 'Mengimpor ke Database...' : 'Mulai Impor Sekarang'}
                </button>
              </div>

              {csvPreview.warnings.length > 0 && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">Catatan Validasi ({csvPreview.warnings.length}):</p>
                  <ul className="mt-1 list-disc pl-5">
                    {csvPreview.warnings.slice(0, 6).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================
          INNER TAB 3: MUTASI & REKAP PENDUDUK KELURAHAN
          =================================================================== */}
      {innerTab === 'mutasi' && perms.canManageHouseholds && (
        <div className="space-y-6">
          {/* Auto-Sync Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Hitung Otomatis Statistik Kependudukan dari Database KK
              </h2>
              <p className="mt-1 text-xs text-slate-700">
                Terhitung saat ini dari data KK aktif:{' '}
                <strong>{activeStats.kk} KK</strong> •{' '}
                <strong>{activeStats.male} Laki-laki</strong> •{' '}
                <strong>{activeStats.female} Perempuan</strong> (Total{' '}
                <strong>{activeStats.total} Jiwa</strong>).
              </p>
              <p className="text-[11px] text-slate-500">
                Tampil di Beranda saat ini: {rtProfile?.total_kk} KK, {rtProfile?.total_male}{' '}
                L, {rtProfile?.total_female} P ({rtProfile?.stats_period}).
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncStatsToBeranda}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <RefreshCw className="h-4 w-4" />
              Sinkronkan ke Beranda
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Form Catat Mutasi */}
            <form
              onSubmit={handleAddMutation}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
            >
              <h3 className="text-base font-extrabold text-slate-900">
                Catat Mutasi Penduduk Bulanan
              </h3>
              <p className="text-xs text-slate-500">
                Catat kelahiran, kematian, pindah keluar, atau kedatangan warga baru untuk
                Rekap Laporan ke Kelurahan Cipondoh.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={mutationForm.mutation_date}
                  onChange={(e) =>
                    setMutationForm({ ...mutationForm, mutation_date: e.target.value })
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <select
                  value={mutationForm.mutation_type}
                  onChange={(e) =>
                    setMutationForm({ ...mutationForm, mutation_type: e.target.value })
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                >
                  <option value="lahir">Lahir</option>
                  <option value="datang">Datang / Warga Baru</option>
                  <option value="pindah">Pindah Keluar</option>
                  <option value="mati">Meninggal Dunia</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={mutationForm.full_name}
                  onChange={(e) =>
                    setMutationForm({ ...mutationForm, full_name: e.target.value })
                  }
                  placeholder="Nama Lengkap *"
                  className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <select
                  value={mutationForm.gender}
                  onChange={(e) =>
                    setMutationForm({ ...mutationForm, gender: e.target.value })
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>

              <select
                value={mutationForm.household_id}
                onChange={(e) =>
                  setMutationForm({
                    ...mutationForm,
                    household_id: e.target.value,
                    family_member_id: '',
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Unit Rumah (opsional) --</option>
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.house_code} ({h.head_of_family})
                  </option>
                ))}
              </select>

              {(mutationForm.mutation_type === 'mati' ||
                mutationForm.mutation_type === 'pindah') &&
                mutationForm.household_id && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                    <label className="mb-1 block text-xs font-bold text-amber-900">
                      Pilih Anggota KK (otomatis ubah status Data KK ke{' '}
                      {mutationForm.mutation_type === 'mati' ? 'Meninggal' : 'Pindah'}):
                    </label>
                    <select
                      value={mutationForm.family_member_id}
                      onChange={(e) => {
                        const mid = e.target.value;
                        const mem = (
                          membersByHouse.get(mutationForm.household_id) || []
                        ).find((x) => x.id === mid);
                        setMutationForm((prev) => ({
                          ...prev,
                          family_member_id: mid,
                          full_name: mem ? mem.full_name : prev.full_name,
                          gender: mem ? mem.gender : prev.gender,
                        }));
                      }}
                      className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="">-- Input manual / tidak ditautkan --</option>
                      {(membersByHouse.get(mutationForm.household_id) || [])
                        .filter((m) => m.status === 'aktif')
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.full_name} ({m.relation} — {m.gender})
                          </option>
                        ))}
                    </select>
                  </div>
                )}

              <input
                type="text"
                value={mutationForm.notes}
                onChange={(e) =>
                  setMutationForm({ ...mutationForm, notes: e.target.value })
                }
                placeholder="Keterangan singkat (mis: Pindah ke Bekasi / Kelahiran anak ke-2)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <button
                type="submit"
                className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
              >
                + Simpan Catatan Mutasi
              </button>
            </form>

            {/* Rekap Tabel Kelurahan */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Rekap Laporan Penduduk ke Kelurahan
                  </h3>
                  <p className="text-xs text-slate-500">
                    Format resmi Kelurahan Cipondoh (Bulan Lalu, Lahir, Mati, Pindah, Datang,
                    Bulan Ini, KK)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="month"
                    value={mutationPeriod}
                    onChange={(e) => setMutationPeriod(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => exportPopulationRecapCsv(mutationRecap, mutationPeriod)}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        printPopulationRecapKelurahan({
                          summary: mutationRecap,
                          mutations: periodMutations,
                          periodMonth: mutationPeriod,
                          rtProfile,
                          officials,
                        });
                      } catch (err) {
                        onNotify?.(err.message, 'error');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak PDF
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {[
                  { lbl: 'Bulan Lalu', val: mutationRecap.prevTotal, sub: `${mutationRecap.prevMale}L/${mutationRecap.prevFemale}P` },
                  { lbl: 'Lahir', val: mutationRecap.lahirTotal, sub: `${mutationRecap.lahirL}L/${mutationRecap.lahirP}P` },
                  { lbl: 'Mati', val: mutationRecap.matiTotal, sub: `${mutationRecap.matiL}L/${mutationRecap.matiP}P` },
                  { lbl: 'Pindah', val: mutationRecap.pindahTotal, sub: `${mutationRecap.pindahL}L/${mutationRecap.pindahP}P` },
                  { lbl: 'Datang', val: mutationRecap.datangTotal, sub: `${mutationRecap.datangL}L/${mutationRecap.datangP}P` },
                  { lbl: 'Bulan Ini', val: mutationRecap.currentTotal, sub: `${mutationRecap.currentKk} KK` },
                ].map((c) => (
                  <div
                    key={c.lbl}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center"
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-500">{c.lbl}</p>
                    <p className="mt-0.5 text-lg font-extrabold text-slate-900">{c.val}</p>
                    <p className="text-[10px] text-slate-500">{c.sub}</p>
                  </div>
                ))}
              </div>

              <div className="divide-y divide-slate-100">
                {periodMutations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Nihil mutasi penduduk pada {formatPeriodMonth(mutationPeriod)}.
                  </p>
                ) : (
                  periodMutations.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div>
                        <span
                          className={`mr-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            MUTATION_TYPES[m.mutation_type]?.badge || ''
                          }`}
                        >
                          {MUTATION_TYPES[m.mutation_type]?.label || m.mutation_type}
                        </span>
                        <strong className="text-slate-900">{m.full_name}</strong> ({m.gender})
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {formatDate(m.mutation_date)}
                          {m.house_code ? ` • ${m.house_code}` : ''}
                          {m.notes ? ` • ${m.notes}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMutation(m.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          INNER TAB 4: AKUN LOGIN, JABATAN, RESET SANDI & PENGURUS BERANDA
          =================================================================== */}
      {innerTab === 'akun' && perms.canManageAccounts && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-extrabold text-slate-900">
              Manajemen Akun Login Warga & Penetapan Jabatan ({profiles.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Warga yang aktivasi mandiri pakai NIK + Tanggal Lahir otomatis terverifikasi &
              tertaut ke rumahnya. Pengurus juga dapat menetapkan jabatan atau membantu{' '}
              <strong>Reset Sandi</strong> warga yang lupa password.
            </p>
            {/* Mobile Account Cards (< md) */}
            <div className="mt-4 space-y-3 md:hidden">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900">{p.full_name}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {p.nik ? `NIK: ${maskNik(p.nik)}` : p.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateProfileAdmin(p.id, { is_verified: !p.is_verified })
                      }
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        p.is_verified
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.is_verified ? 'Terverifikasi ✓' : 'Verifikasi'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                        Unit Rumah
                      </label>
                      <select
                        value={p.household_id || ''}
                        onChange={(e) =>
                          handleUpdateProfileAdmin(p.id, {
                            household_id: e.target.value || null,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value="">-- Belum ditautkan --</option>
                        {households.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.house_code} ({h.head_of_family})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                          Jabatan / Peran
                        </label>
                        <select
                          value={p.role}
                          disabled={
                            p.id === user.id ||
                            (p.role === 'super_admin' && !perms.canAssignSuperAdmin)
                          }
                          onChange={(e) =>
                            handleUpdateProfileAdmin(p.id, {
                              role: e.target.value,
                              is_verified: e.target.value !== 'warga' ? true : p.is_verified,
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold disabled:bg-slate-100"
                        >
                          <option value="warga">Warga RT 003</option>
                          {perms.canAssignSuperAdmin && (
                            <option value="super_admin">Administrator Sistem</option>
                          )}
                          <option value="ketua_rt">Ketua RT</option>
                          <option value="sekretaris">Sekretaris RT</option>
                          <option value="bendahara">Bendahara RT</option>
                          <option value="seksi_kegiatan">Bidang / Seksi Kegiatan</option>
                        </select>
                      </div>
                      {!(p.role === 'super_admin' && !perms.canAssignSuperAdmin) && (
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(p);
                            setNewResetPassword('');
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-bold text-amber-800"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Account Table (>= md) */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <th className="px-3 py-2.5">Nama & Identitas Login</th>
                    <th className="px-3 py-2.5">Tautan Unit Rumah</th>
                    <th className="px-3 py-2.5">Jabatan / Peran</th>
                    <th className="px-3 py-2.5">Verifikasi</th>
                    <th className="px-3 py-2.5 text-right">Reset Sandi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profiles.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-3">
                        <p className="font-bold text-slate-900">{p.full_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {p.nik ? `NIK: ${maskNik(p.nik)}` : p.email}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={p.household_id || ''}
                          onChange={(e) =>
                            handleUpdateProfileAdmin(p.id, {
                              household_id: e.target.value || null,
                            })
                          }
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        >
                          <option value="">-- Belum ditautkan --</option>
                          {households.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.house_code} ({h.head_of_family})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={p.role}
                          disabled={
                            p.id === user.id ||
                            (p.role === 'super_admin' && !perms.canAssignSuperAdmin)
                          }
                          onChange={(e) =>
                            handleUpdateProfileAdmin(p.id, {
                              role: e.target.value,
                              is_verified: e.target.value !== 'warga' ? true : p.is_verified,
                            })
                          }
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold disabled:bg-slate-100"
                        >
                          <option value="warga">Warga RT 003</option>
                          {perms.canAssignSuperAdmin && (
                            <option value="super_admin">Administrator Sistem</option>
                          )}
                          <option value="ketua_rt">Ketua RT</option>
                          <option value="sekretaris">Sekretaris RT</option>
                          <option value="bendahara">Bendahara RT</option>
                          <option value="seksi_kegiatan">Bidang / Seksi Kegiatan</option>
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateProfileAdmin(p.id, { is_verified: !p.is_verified })
                          }
                          className={`rounded-lg px-3 py-1 font-bold ${
                            p.is_verified
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.is_verified ? 'Terverifikasi ✓' : 'Verifikasi'}
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right">
                        {!(p.role === 'super_admin' && !perms.canAssignSuperAdmin) && (
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(p);
                              setNewResetPassword('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset Sandi
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Public Officials Editor (Beranda & PDF Signatures) */}
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleSaveOfficial}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-800">
                  <Award className="h-5 w-5" />
                  <h3 className="text-base font-extrabold text-slate-900">
                    {editingOfficialId ? 'Edit Pengurus Beranda' : 'Tambah Pengurus Beranda'}
                  </h3>
                </div>
                {editingOfficialId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOfficialId(null);
                      clearPendingOfficialPhoto();
                      setOfficialForm({
                        position: '',
                        full_name: '',
                        house_address: '',
                        phone: '',
                        display_order: (officials?.length || 0) + 1,
                        period: '2026–2031',
                      });
                    }}
                    className="text-xs font-bold text-slate-500 hover:underline"
                  >
                    Batal
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Susunan pengurus ini tampil di halaman Beranda (lengkap dengan foto formal potret
                4:5) &amp; kolom tanda tangan cetak PDF resmi RT 003.
              </p>

              {/* Formal Portrait Picker (4:5 Preview) */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3">
                <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                  {officialPhotoPreview ? (
                    <img
                      src={officialPhotoPreview}
                      alt="Pratinjau foto pengurus"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-400">
                      <Camera className="h-5 w-5" />
                      <span className="mt-0.5 text-[9px] font-bold">4:5</span>
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-extrabold text-slate-800">Foto Formal Pengurus (Opsional)</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    Disarankan foto setengah badan (batik/kemeja rapi). Otomatis dikompres tajam.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-700">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{officialPhotoPreview ? 'Ganti Foto' : 'Pilih Foto'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handlePickOfficialFormPhoto(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {officialPhotoFile && (
                      <button
                        type="button"
                        onClick={clearPendingOfficialPhoto}
                        className="text-[11px] font-bold text-rose-600 hover:underline"
                      >
                        Batal Pilih
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <input
                type="text"
                required
                value={officialForm.position}
                onChange={(e) => setOfficialForm({ ...officialForm, position: e.target.value })}
                placeholder="Jabatan (mis: Ketua RT / Sekretaris / Seksi Keamanan) *"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={officialForm.full_name}
                onChange={(e) => setOfficialForm({ ...officialForm, full_name: e.target.value })}
                placeholder="Nama Lengkap Pengurus *"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={officialForm.house_address}
                onChange={(e) =>
                  setOfficialForm({ ...officialForm, house_address: e.target.value })
                }
                placeholder="Alamat Rumah (mis: Jl. Gitar Blok E/11) *"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="tel"
                  value={officialForm.phone}
                  onChange={(e) => setOfficialForm({ ...officialForm, phone: e.target.value })}
                  placeholder="No. WA (opsional)"
                  className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={officialForm.display_order}
                  onChange={(e) =>
                    setOfficialForm({ ...officialForm, display_order: e.target.value })
                  }
                  placeholder="Urutan"
                  className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  title="Urutan tampil"
                />
              </div>
              <input
                type="text"
                value={officialForm.period}
                onChange={(e) => setOfficialForm({ ...officialForm, period: e.target.value })}
                placeholder="Masa Bakti (mis: 2026–2031)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={savingOfficial}
                className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingOfficial
                  ? 'Menyimpan...'
                  : editingOfficialId
                  ? 'Simpan Perubahan Pengurus'
                  : '+ Tambah ke Susunan Beranda'}
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900">
                  Susunan Pengurus Publik Saat Ini ({officials?.length || 0})
                </h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  Klik <strong>Foto</strong> untuk unggah langsung per pengurus
                </span>
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {(officials || []).map((off) => {
                  const isUploadingPhoto = uploadingOfficialPhotoId === off.id;
                  return (
                    <div
                      key={off.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs sm:flex-nowrap"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        {/* 4:5 Formal Portrait Thumbnail */}
                        <div className="relative aspect-[4/5] w-13 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-2xs">
                          {off.photo_url ? (
                            <img
                              src={off.photo_url}
                              alt={off.full_name}
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-emerald-50 to-slate-100 text-emerald-700">
                              <Camera className="h-4 w-4 opacity-60" />
                              <span className="mt-0.5 text-[9px] font-extrabold">
                                Belum Ada
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            #{off.display_order} • {off.position}
                          </span>
                          <p className="mt-1 truncate text-sm font-bold text-slate-900">
                            {off.full_name}
                          </p>
                          <p className="truncate text-slate-500">
                            {off.house_address}
                            {off.phone ? ` • WA: ${off.phone}` : ''} • Periode {off.period}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <label
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white ${
                            isUploadingPhoto ? 'pointer-events-none opacity-60' : ''
                          }`}
                          title="Unggah atau ganti foto formal pengurus"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <span>
                            {isUploadingPhoto
                              ? 'Mengunggah...'
                              : off.photo_url
                              ? 'Ganti Foto'
                              : 'Unggah Foto'}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            disabled={isUploadingPhoto}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleQuickUploadOfficialPhoto(off, f);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        {off.photo_url && (
                          <button
                            type="button"
                            onClick={() => handleRemoveOfficialPhotoConfirm(off)}
                            className="rounded-lg border border-rose-200 bg-rose-50/70 px-2 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            title="Hapus Foto Formal"
                          >
                            Hapus Foto
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setEditingOfficialId(off.id);
                            clearPendingOfficialPhoto();
                            setOfficialPhotoPreview(off.photo_url || null);
                            setOfficialForm({
                              position: off.position || '',
                              full_name: off.full_name || '',
                              house_address: off.house_address || '',
                              phone: off.phone || '',
                              display_order: off.display_order || 1,
                              period: off.period || '2026–2031',
                            });
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                          title="Edit Data Pengurus"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOfficial(off)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Hapus Pengurus"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: TAMBAH / EDIT UNIT RUMAH & PEMILIK-PENGONTRAK
          =================================================================== */}
      {houseModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setHouseModalOpen(false)}
            className="modal-backdrop-enter fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="modal-panel-enter flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
                <h3 className="text-lg font-extrabold text-slate-900">
                  {editingHouseId ? 'Edit Unit Rumah / KK' : 'Tambah Unit Rumah / KK Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setHouseModalOpen(false)}
                  aria-label="Tutup"
                  className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                onSubmit={handleSaveHousehold}
                className="flex-1 space-y-3 overflow-y-auto px-6 py-5 text-xs"
              >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nama Jalan *</label>
                  <input
                    type="text"
                    required
                    value={houseForm.street_name}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, street_name: e.target.value })
                    }
                    placeholder="Jl. Gitar / Jl. Jazz"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Blok / Nomor *</label>
                  <input
                    type="text"
                    required
                    value={houseForm.block_number}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, block_number: e.target.value })
                    }
                    placeholder="Blok E/11"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Kepala Keluarga / Penghuni *
                  </label>
                  <input
                    type="text"
                    required
                    value={houseForm.head_of_family}
                    onChange={(e) =>
                      setHouseForm({ ...houseForm, head_of_family: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Nomor KK (16 digit)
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
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Status Hunian</label>
                  <select
                    value={houseForm.occupancy_status}
                    onChange={(e) =>
                      setHouseForm({
                        ...houseForm,
                        occupancy_status: e.target.value,
                        owner_same_as_resident:
                          e.target.value === 'tidak_tetap'
                            ? false
                            : houseForm.owner_same_as_resident,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {Object.entries(OCCUPANCY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v} — {formatRupiah(defaultTariffForOccupancy(k))}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    No. HP / WA Penghuni
                  </label>
                  <input
                    type="tel"
                    value={houseForm.phone}
                    onChange={(e) => setHouseForm({ ...houseForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Pemisahan Pemilik Rumah vs Pengontrak */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                <label className="flex items-center gap-2 font-bold text-amber-950">
                  <input
                    type="checkbox"
                    checked={houseForm.owner_same_as_resident}
                    onChange={(e) =>
                      setHouseForm({
                        ...houseForm,
                        owner_same_as_resident: e.target.checked,
                      })
                    }
                  />
                  Penghuni adalah Pemilik Rumah sendiri (bukan kontrakan/sewa)
                </label>

                {!houseForm.owner_same_as_resident && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="mb-1 block font-bold text-amber-900">
                        Pemilik adalah Warga RT 003? (Tautkan ke rumah tinggal pemilik)
                      </label>
                      <select
                        value={houseForm.owner_household_id}
                        onChange={(e) =>
                          setHouseForm({
                            ...houseForm,
                            owner_household_id: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">-- Pemilik di luar RT 003 / isi manual --</option>
                        {households
                          .filter((x) => x.id !== editingHouseId)
                          .map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.head_of_family} — {x.house_code}
                            </option>
                          ))}
                      </select>
                    </div>

                    {!houseForm.owner_household_id && (
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={houseForm.owner_name}
                          onChange={(e) =>
                            setHouseForm({ ...houseForm, owner_name: e.target.value })
                          }
                          placeholder="Nama Pemilik Rumah"
                          className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                        />
                        <input
                          type="tel"
                          value={houseForm.owner_phone}
                          onChange={(e) =>
                            setHouseForm({ ...houseForm, owner_phone: e.target.value })
                          }
                          placeholder="No. HP Pemilik"
                          className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block font-bold text-amber-900">
                        Penanggung Jawab Pembayaran IPL
                      </label>
                      <select
                        value={houseForm.ipl_payer}
                        onChange={(e) =>
                          setHouseForm({ ...houseForm, ipl_payer: e.target.value })
                        }
                        className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                      >
                        <option value="penghuni">Penghuni / Pengontrak</option>
                        <option value="pemilik">Pemilik Rumah</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setHouseModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800"
                >
                  Simpan Unit Rumah
                </button>
              </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ===================================================================
          MODAL: TAMBAH / EDIT ANGGOTA KARTU KELUARGA (FULL DUKCAPIL FIELDS)
          =================================================================== */}
      {memberModalHouse &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setMemberModalHouse(null)}
            className="modal-backdrop-enter fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="modal-panel-enter flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-4 text-white">
                <div>
                  <h3 className="text-base font-extrabold sm:text-lg">
                    {editingMemberId ? 'Edit Data Anggota KK' : 'Tambah Anggota Kartu Keluarga'}
                  </h3>
                  <p className="text-xs text-emerald-100">
                    Unit Rumah: <strong className="text-white">{memberModalHouse.house_code}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMemberModalHouse(null)}
                  aria-label="Tutup"
                  className="rounded-xl p-1.5 text-emerald-100 transition hover:bg-white/15 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                onSubmit={handleSaveMember}
                className="grid flex-1 gap-3 overflow-y-auto px-6 py-5 text-xs sm:grid-cols-2"
              >
              <div>
                <label className="mb-1 block font-bold text-slate-700">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={memberForm.full_name}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, full_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  NIK (16 Digit — untuk Login Mandiri)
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
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Jenis Kelamin *</label>
                <select
                  value={memberForm.gender}
                  onChange={(e) => setMemberForm({ ...memberForm, gender: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Hubungan Dalam Keluarga *
                </label>
                <select
                  value={memberForm.relation}
                  onChange={(e) => setMemberForm({ ...memberForm, relation: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {FAMILY_RELATIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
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
                  placeholder="Tangerang"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Tanggal Lahir (wajib untuk aktivasi NIK)
                </label>
                <input
                  type="date"
                  value={memberForm.birth_date}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, birth_date: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Agama</label>
                <select
                  value={memberForm.religion}
                  onChange={(e) => setMemberForm({ ...memberForm, religion: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {RELIGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Pendidikan</label>
                <select
                  value={memberForm.education}
                  onChange={(e) => setMemberForm({ ...memberForm, education: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                  placeholder="Karyawan Swasta / PNS / Pelajar / IRT"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Status Perkawinan</label>
                <select
                  value={memberForm.marital_status}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, marital_status: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {MARITAL_STATUSES.map((ms) => (
                    <option key={ms} value={ms}>
                      {ms}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Golongan Darah</label>
                <select
                  value={memberForm.blood_type}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, blood_type: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kewarganegaraan</label>
                  <select
                    value={memberForm.citizenship}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, citizenship: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                  >
                    {CITIZENSHIPS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Status Domisili</label>
                  <select
                    value={memberForm.status}
                    onChange={(e) => setMemberForm({ ...memberForm, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="pindah">Pindah</option>
                    <option value="meninggal">Meninggal</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 font-semibold text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={memberForm.is_resident_ktp}
                  onChange={(e) =>
                    setMemberForm({ ...memberForm, is_resident_ktp: e.target.checked })
                  }
                />
                Memiliki KTP / KK alamat RT 003 (Warga Tetap)
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setMemberModalHouse(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800"
                >
                  Simpan Data KK
                </button>
              </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ===================================================================
          MODAL: RESET KATA SANDI WARGA OLEH PENGURUS
          =================================================================== */}
      {resetTarget &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setResetTarget(null)}
            className="modal-backdrop-enter fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="modal-panel-enter w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-extrabold text-slate-900">
                Reset Kata Sandi Akun
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Akun: <strong>{resetTarget.full_name}</strong> (
                {resetTarget.nik ? `NIK ${maskNik(resetTarget.nik)}` : resetTarget.email})
              </p>
              <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Kata Sandi Baru (minimal 6 karakter) *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    placeholder="Masukkan kata sandi baru untuk warga..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={resetting}
                    className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
                  >
                    {resetting ? 'Mereset...' : 'Simpan Sandi Baru'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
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
