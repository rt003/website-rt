import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  BookMarked,
  ClipboardList,
  MessageSquareWarning,
  Printer,
  Plus,
  Trash2,
  Download,
  Wand2,
  AlertTriangle,
  CheckCircle2,
  BookmarkPlus,
  Edit3,
  X,
  BellRing,
  MessageCircle,
  PenTool,
  CheckCheck,
  UserCheck,
  Paperclip,
  FileImage,
  ExternalLink,
  ThumbsUp,
  Zap,
  Settings2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  LETTER_STATUS_META,
  REPORT_STATUS_META,
  REPORT_TYPE_LABELS,
  formatDate,
  formatDateTime,
  formatPeriodMonth,
  formatWhatsAppLink,
  getCurrentPeriodWib,
  getTodayDateWib,
} from '../utils/format';
import { useModalBehavior } from '../utils/useModalBehavior';
import ConfirmDialog from './ConfirmDialog';
import { maskNik, openKkDocument } from '../utils/residents';
import { getRoleMeta } from '../utils/roles';
import {
  LETTER_CODES_META,
  LETTER_TEMPLATE_META,
  MARITAL_CERT_VARIANTS,
  buildOfficialLetterNumber,
  exportAgendaLettersCsv,
  exportPerformanceReportCsv,
  getNextSequenceForCode,
  inferTemplateFromRequestType,
  isBelumMenikahRequestType,
  openLetterAttachment,
  openReportAttachment,
  parseSequenceFromLetterNumber,
  printOfficialLetterPdf,
  printPerformanceReportPdf,
} from '../utils/secretariat';

const EMPTY_OFFICIAL_LETTER = {
  template_type: 'surat_pengantar',
  letter_date: getTodayDateWib(),
  letter_number: '',
  subject: '',
  recipient_name: '',
  recipient_nik: '',
  recipient_gender: 'Laki-Laki',
  recipient_birth_info: '',
  recipient_religion: 'Islam',
  recipient_occupation: '',
  recipient_address: '',
  content: '',
  death_date: '',
  death_time: '',
  death_place: '',
  death_suket_number: '',
  death_suket_date: '',
  death_cause: 'Sakit',
  cert_subtype: 'umum',
  marital_cert_variant: 'belum_menikah',
  spouse_name: '',
  spouse_event_date: '',
  event_date: '',
  event_time: 'Pukul 09.00 s.d. selesai WIB',
  event_place: '',
  event_agenda: '',
};

export default function SecretariatManager({
  user,
  profile,
  perms,
  rtProfile,
  officials,
  households,
  bills,
  letters,
  reports,
  onReloadAdmin,
  onNotify,
}) {
  const [innerTab, setInnerTab] = useState(
    perms.canManageLetters ? 'permohonan' : 'laporan'
  );

  const [officialLetters, setOfficialLetters] = useState([]);
  const [numberOffsetsByYear, setNumberOffsetsByYear] = useState({});
  const [perfReports, setPerfReports] = useState([]);
  const [allMembers, setAllMembers] = useState([]);
  const [loadingExtra, setLoadingExtra] = useState(false);

  // Starting Number / Mid-Year Migration Modal
  const [offsetModalOpen, setOffsetModalOpen] = useState(false);
  const [offsetYear, setOffsetYear] = useState(new Date().getFullYear());
  const [offsetForm, setOffsetForm] = useState({ SP: 0, KET: 0, SE: 0, UND: 0, KEP: 0 });
  const [offsetNotes, setOffsetNotes] = useState('');
  const [savingOffsets, setSavingOffsets] = useState(false);

  // Agenda Filter & Create/Edit Modal
  const [agendaCodeFilter, setAgendaCodeFilter] = useState('ALL');
  const [letterModalOpen, setLetterModalOpen] = useState(false);
  const [editingLetterId, setEditingLetterId] = useState(null);
  const [letterForm, setLetterForm] = useState(EMPTY_OFFICIAL_LETTER);
  const [savingLetter, setSavingLetter] = useState(false);

  // Performance Report State
  const [perfPeriod, setPerfPeriod] = useState(getCurrentPeriodWib);
  const [perfForm, setPerfForm] = useState({
    activity_date: getTodayDateWib(),
    description: '',
    location: 'Jl. Gitar / Lingkungan RT 003',
    notes: '',
  });
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useModalBehavior(offsetModalOpen, () => setOffsetModalOpen(false));
  useModalBehavior(letterModalOpen, () => setLetterModalOpen(false));

  // Resident Reports Filter
  const [reportStatusFilter, setReportStatusFilter] = useState('all');
  // Letter Requests Filter
  const [requestStatusFilter, setRequestStatusFilter] = useState('all');

  const loadSecretariatData = useCallback(async () => {
    setLoadingExtra(true);
    try {
      const tasks = [
        perms.canManageLetters
          ? supabase
              .from('official_letters')
              .select('*')
              .order('letter_date', { ascending: false })
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        supabase
          .from('performance_reports')
          .select('*')
          .order('activity_date', { ascending: true }),
        perms.canManageLetters
          ? supabase
              .from('family_members')
              .select('*, households(house_code)')
              .eq('status', 'aktif')
              .order('full_name', { ascending: true })
          : Promise.resolve({ data: [] }),
        perms.canManageLetters
          ? supabase
              .from('letter_number_settings')
              .select('*')
              .order('letter_year', { ascending: false })
          : Promise.resolve({ data: [] }),
      ];

      const [olRes, prRes, memRes, offRes] = await Promise.all(tasks);
      setOfficialLetters(olRes.data || []);
      setPerfReports(prRes.data || []);
      setAllMembers(memRes.data || []);

      const offsetsMap = {};
      for (const row of offRes.data || []) {
        offsetsMap[String(row.letter_year)] = {
          ...(row.last_numbers || {}),
          _notes: row.notes || '',
        };
      }
      setNumberOffsetsByYear(offsetsMap);
    } catch (err) {
      onNotify?.(err.message || 'Gagal memuat data kesekretariatan.', 'error');
    } finally {
      setLoadingExtra(false);
    }
  }, [perms.canManageLetters, onNotify]);

  useEffect(() => {
    loadSecretariatData();
  }, [loadSecretariatData]);

  // Map household_id -> count of unpaid/arrears IPL bills (for ART Pasal 5 check)
  const arrearsByHousehold = useMemo(() => {
    const map = new Map();
    for (const b of bills || []) {
      if (b.status === 'tunggakan' || b.status === 'belum_bayar') {
        map.set(b.household_id, (map.get(b.household_id) || 0) + 1);
      }
    }
    return map;
  }, [bills]);

  const membersByHousehold = useMemo(() => {
    const map = new Map();
    for (const m of allMembers) {
      if (!map.has(m.household_id)) map.set(m.household_id, []);
      map.get(m.household_id).push(m);
    }
    return map;
  }, [allMembers]);

  const householdById = useMemo(() => {
    const map = new Map();
    for (const h of households || []) {
      map.set(h.id, h);
    }
    return map;
  }, [households]);

  // Update resident letter request (with paraf & Ketua RT sign-off tracking)
  const handleUpdateLetterRequest = async (
    letterId,
    status,
    letterNumber,
    adminNotes,
    handoverMode = null
  ) => {
    try {
      const payload = {
        status,
        letter_number: letterNumber?.trim() || null,
        admin_notes: adminNotes?.trim() || null,
      };
      if (handoverMode !== undefined) {
        payload.handover_mode = handoverMode || null;
      }
      if (status === 'menunggu_ttd') {
        payload.paraf_at = new Date().toISOString();
        payload.paraf_by = user?.id || null;
      }
      if (status === 'selesai') {
        payload.signed_at = new Date().toISOString();
        payload.signed_by = user?.id || null;
      }

      const { error } = await supabase
        .from('letter_requests')
        .update(payload)
        .eq('id', letterId);
      if (error) throw error;
      const statusLabel = LETTER_STATUS_META[status]?.label || status;
      onNotify?.(`Status surat diperbarui ke: ${statusLabel}.`, 'success');
      await onReloadAdmin?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal memperbarui surat.', 'error');
    }
  };

  // Auto-generate next official letter number for a resident request
  const suggestNumberForRequest = (req) => {
    const tpl = inferTemplateFromRequestType(req.letter_type);
    const code = LETTER_TEMPLATE_META[tpl]?.code || 'SP';
    const today = getTodayDateWib();
    const year = Number(today.slice(0, 4));
    const seq = getNextSequenceForCode(officialLetters, code, year, numberOffsetsByYear);
    return buildOfficialLetterNumber(code, seq, today);
  };

  // Build printable letter object from a resident request (prioritizing citizen self-filled biodata)
  const buildLetterFromRequest = (req, overrideNumber = null) => {
    const tpl = inferTemplateFromRequestType(req.letter_type);
    const d = req.applicant_details || {};
    const houseMembers = req.household_id
      ? membersByHousehold.get(req.household_id) || []
      : [];
    const matchedMember =
      (d.member_id && houseMembers.find((m) => m.id === d.member_id)) ||
      houseMembers.find(
        (m) => m.full_name.toLowerCase() === (req.applicant_name || '').toLowerCase()
      ) ||
      houseMembers[0];

    const birthInfo =
      d.birth_info && d.birth_info !== '-'
        ? d.birth_info
        : d.birth_place || d.birth_date
        ? `${d.birth_place || '-'}, ${d.birth_date ? formatDate(d.birth_date) : '-'}`
        : matchedMember
        ? `${matchedMember.birth_place || '-'}, ${
            matchedMember.birth_date
              ? formatDate(matchedMember.birth_date)
              : matchedMember.birth_year || '-'
          }`
        : '-';

    const isMaritalReq =
      tpl === 'surat_keterangan' &&
      (d.cert_subtype === 'belum_menikah' ||
        Boolean(d.marital_cert_variant) ||
        isBelumMenikahRequestType(req.letter_type));

    const extraMeta =
      tpl === 'surat_kematian'
        ? {
            death_date: d.death_date || '',
            death_time: d.death_time || '',
            death_place: d.death_place || '',
            death_suket_number: d.death_suket_number || '',
            death_suket_date: d.death_suket_date || '',
            death_cause: d.death_cause || 'Sakit',
          }
        : isMaritalReq
        ? {
            cert_subtype: 'belum_menikah',
            marital_cert_variant: d.marital_cert_variant || 'belum_menikah',
            spouse_name: d.spouse_name || '',
            spouse_event_date: d.spouse_event_date || '',
          }
        : {};

    return {
      template_type: tpl,
      letter_date: getTodayDateWib(),
      letter_number: overrideNumber || req.letter_number || suggestNumberForRequest(req),
      subject: req.letter_type,
      recipient_name: req.applicant_name || matchedMember?.full_name || '-',
      recipient_nik: d.nik || matchedMember?.nik || '-',
      recipient_gender:
        d.gender ||
        (matchedMember?.gender === 'P'
          ? 'Perempuan'
          : matchedMember?.gender === 'L'
          ? 'Laki-Laki'
          : '-'),
      recipient_birth_info: birthInfo,
      recipient_religion: d.religion || matchedMember?.religion || 'Islam',
      recipient_occupation: d.occupation || matchedMember?.occupation || '-',
      recipient_address: req.house_address,
      content: req.purpose,
      extra_meta: extraMeta,
    };
  };

  const handlePrintRequest = (req, currentNumber) => {
    try {
      const letterObj = buildLetterFromRequest(req, currentNumber);
      printOfficialLetterPdf({ letter: letterObj, rtProfile, officials });
    } catch (err) {
      onNotify?.(err.message || 'Gagal membuka jendela cetak PDF.', 'error');
    }
  };

  const handleRecordRequestToAgenda = async (req, currentNumber) => {
    try {
      const letterObj = buildLetterFromRequest(req, currentNumber);
      const code = LETTER_TEMPLATE_META[letterObj.template_type]?.code || 'SP';
      const year = Number(letterObj.letter_date.slice(0, 4));
      const seq =
        parseSequenceFromLetterNumber(letterObj.letter_number) ||
        getNextSequenceForCode(officialLetters, code, year, numberOffsetsByYear);

      const { error } = await supabase.from('official_letters').insert({
        letter_code: code,
        seq_number: seq,
        letter_year: year,
        letter_number: letterObj.letter_number,
        letter_date: letterObj.letter_date,
        template_type: letterObj.template_type,
        subject: letterObj.subject,
        recipient_name: letterObj.recipient_name,
        recipient_nik: letterObj.recipient_nik,
        recipient_gender: letterObj.recipient_gender,
        recipient_birth_info: letterObj.recipient_birth_info,
        recipient_religion: letterObj.recipient_religion,
        recipient_occupation: letterObj.recipient_occupation,
        recipient_address: letterObj.recipient_address,
        content: letterObj.content,
        extra_meta: letterObj.extra_meta || {},
        linked_request_id: req.id,
        created_by: user.id,
      });
      if (error) throw error;
      onNotify?.(`Surat ${letterObj.letter_number} berhasil dicatat ke Buku Agenda!`, 'success');
      await loadSecretariatData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal mencatat ke Buku Agenda (pastikan nomor surat unik).', 'error');
    }
  };

  // Open Starting Number / Migration Offset Modal
  const openOffsetModal = (targetYear = new Date().getFullYear()) => {
    const yr = Number(targetYear) || new Date().getFullYear();
    const existing = numberOffsetsByYear[String(yr)] || {};
    setOffsetYear(yr);
    setOffsetForm({
      SP: Number(existing.SP || 0),
      KET: Number(existing.KET || 0),
      SE: Number(existing.SE || 0),
      UND: Number(existing.UND || 0),
      KEP: Number(existing.KEP || 0),
    });
    setOffsetNotes(existing._notes || '');
    setOffsetModalOpen(true);
  };

  const handleSaveOffsets = async (e) => {
    e.preventDefault();
    setSavingOffsets(true);
    try {
      const cleanCounters = {
        SP: Math.max(0, Math.floor(Number(offsetForm.SP || 0))),
        KET: Math.max(0, Math.floor(Number(offsetForm.KET || 0))),
        SE: Math.max(0, Math.floor(Number(offsetForm.SE || 0))),
        UND: Math.max(0, Math.floor(Number(offsetForm.UND || 0))),
        KEP: Math.max(0, Math.floor(Number(offsetForm.KEP || 0))),
      };
      const { error } = await supabase.from('letter_number_settings').upsert(
        {
          letter_year: Number(offsetYear),
          last_numbers: cleanCounters,
          notes: offsetNotes.trim() || null,
          updated_by: user?.id || null,
        },
        { onConflict: 'letter_year' }
      );
      if (error) throw error;
      onNotify?.(
        `Pengaturan nomor awal surat tahun ${offsetYear} berhasil disimpan.`,
        'success'
      );
      setOffsetModalOpen(false);
      await loadSecretariatData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan pengaturan nomor awal.', 'error');
    } finally {
      setSavingOffsets(false);
    }
  };

  // Open Official Letter Create / Edit Modal
  const openNewOfficialLetter = (tpl = 'surat_pengantar') => {
    const today = getTodayDateWib();
    const code = LETTER_TEMPLATE_META[tpl]?.code || 'SP';
    const seq = getNextSequenceForCode(
      officialLetters,
      code,
      Number(today.slice(0, 4)),
      numberOffsetsByYear
    );
    setEditingLetterId(null);
    setLetterForm({
      ...EMPTY_OFFICIAL_LETTER,
      template_type: tpl,
      letter_date: today,
      letter_number: buildOfficialLetterNumber(code, seq, today),
      recipient_name:
        tpl === 'surat_undangan' || tpl === 'surat_edaran'
          ? 'Bapak/Ibu Warga RT 003'
          : '',
      content:
        tpl === 'surat_undangan'
          ? 'Dalam rangka mempererat tali silaturahmi serta membahas perkembangan lingkungan RT 003 / RW 06, kami mengundang Bapak/Ibu untuk hadir pada acara:'
          : '',
    });
    setLetterModalOpen(true);
  };

  const openEditOfficialLetter = (l) => {
    const m = l.extra_meta || {};
    setEditingLetterId(l.id);
    setLetterForm({
      template_type: l.template_type,
      letter_date: l.letter_date,
      letter_number: l.letter_number,
      subject: l.subject || '',
      recipient_name: l.recipient_name || '',
      recipient_nik: l.recipient_nik || '',
      recipient_gender: l.recipient_gender || 'Laki-Laki',
      recipient_birth_info: l.recipient_birth_info || '',
      recipient_religion: l.recipient_religion || 'Islam',
      recipient_occupation: l.recipient_occupation || '',
      recipient_address: l.recipient_address || '',
      content: l.content || '',
      death_date: m.death_date || '',
      death_time: m.death_time || '',
      death_place: m.death_place || '',
      death_suket_number: m.death_suket_number || '',
      death_suket_date: m.death_suket_date || '',
      death_cause: m.death_cause || 'Sakit',
      cert_subtype: m.cert_subtype || 'umum',
      marital_cert_variant: m.marital_cert_variant || 'belum_menikah',
      spouse_name: m.spouse_name || '',
      spouse_event_date: m.spouse_event_date || '',
      event_date: m.event_date || '',
      event_time: m.event_time || '',
      event_place: m.event_place || '',
      event_agenda: m.event_agenda || '',
    });
    setLetterModalOpen(true);
  };

  const handleSelectMemberPrefill = (memberId) => {
    const m = allMembers.find((x) => x.id === memberId);
    if (!m) return;
    setLetterForm((prev) => ({
      ...prev,
      recipient_name: m.full_name,
      recipient_nik: m.nik || '',
      recipient_gender: m.gender === 'P' ? 'Perempuan' : 'Laki-Laki',
      recipient_birth_info: `${m.birth_place || '-'}, ${
        m.birth_date ? formatDate(m.birth_date) : m.birth_year || '-'
      }`,
      recipient_religion: m.religion || 'Islam',
      recipient_occupation: m.occupation || '',
      recipient_address: m.households?.house_code || '',
    }));
  };

  const handleSaveOfficialLetter = async (e) => {
    e.preventDefault();
    setSavingLetter(true);
    try {
      const code = LETTER_TEMPLATE_META[letterForm.template_type]?.code || 'SP';
      const year = Number((letterForm.letter_date || '').slice(0, 4)) || new Date().getFullYear();
      const seq =
        parseSequenceFromLetterNumber(letterForm.letter_number) ||
        getNextSequenceForCode(officialLetters, code, year, numberOffsetsByYear);

      const extraMeta =
        letterForm.template_type === 'surat_kematian'
          ? {
              death_date: letterForm.death_date,
              death_time: letterForm.death_time,
              death_place: letterForm.death_place,
              death_suket_number: letterForm.death_suket_number,
              death_suket_date: letterForm.death_suket_date,
              death_cause: letterForm.death_cause,
            }
          : letterForm.template_type === 'surat_keterangan' &&
            letterForm.cert_subtype === 'belum_menikah'
          ? {
              cert_subtype: 'belum_menikah',
              marital_cert_variant: letterForm.marital_cert_variant || 'belum_menikah',
              spouse_name: letterForm.spouse_name || '',
              spouse_event_date: letterForm.spouse_event_date || '',
            }
          : letterForm.template_type === 'surat_undangan'
          ? {
              event_date: letterForm.event_date,
              event_time: letterForm.event_time,
              event_place: letterForm.event_place,
              event_agenda: letterForm.event_agenda,
            }
          : {};

      const payload = {
        letter_code: code,
        seq_number: seq,
        letter_year: year,
        letter_number: letterForm.letter_number.trim(),
        letter_date: letterForm.letter_date,
        template_type: letterForm.template_type,
        subject:
          letterForm.subject.trim() ||
          (letterForm.template_type === 'surat_kematian'
            ? 'Surat Keterangan Kematian'
            : LETTER_TEMPLATE_META[letterForm.template_type]?.label || 'Surat Resmi'),
        recipient_name: letterForm.recipient_name.trim() || null,
        recipient_nik: letterForm.recipient_nik.trim() || null,
        recipient_gender: letterForm.recipient_gender || null,
        recipient_birth_info: letterForm.recipient_birth_info.trim() || null,
        recipient_religion: letterForm.recipient_religion.trim() || null,
        recipient_occupation: letterForm.recipient_occupation.trim() || null,
        recipient_address: letterForm.recipient_address.trim() || null,
        content:
          letterForm.content.trim() ||
          (letterForm.template_type === 'surat_kematian'
            ? 'Surat Keterangan Kematian berdasarkan laporan ahli waris'
            : ''),
        extra_meta: extraMeta,
      };

      if (editingLetterId) {
        const { error } = await supabase
          .from('official_letters')
          .update(payload)
          .eq('id', editingLetterId);
        if (error) throw error;
        onNotify?.('Surat resmi berhasil diperbarui.', 'success');
      } else {
        const { error } = await supabase.from('official_letters').insert({
          ...payload,
          seq_number: seq,
          created_by: user.id,
        });
        if (error) throw error;
        onNotify?.(`Surat resmi ${payload.letter_number} tersimpan di Buku Agenda.`, 'success');
      }

      setLetterModalOpen(false);
      await loadSecretariatData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan surat resmi.', 'error');
    } finally {
      setSavingLetter(false);
    }
  };

  const handleDeleteOfficialLetter = (l) => {
    setConfirmModal({
      title: 'Hapus Surat dari Buku Agenda?',
      message: `Hapus arsip surat nomor ${l.letter_number} (${l.subject}) secara permanen dari Buku Agenda Surat Keluar RT 003?`,
      confirmLabel: 'Ya, Hapus Arsip Surat',
      action: async () => {
        const { error } = await supabase.from('official_letters').delete().eq('id', l.id);
        if (error) throw error;
        onNotify?.('Surat dihapus dari Buku Agenda.', 'success');
        await loadSecretariatData();
      },
    });
  };

  // Performance Report CRUD
  const handleAddPerfReport = async (e) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('performance_reports').insert({
        activity_date: perfForm.activity_date,
        period_month: perfForm.activity_date.slice(0, 7),
        description: perfForm.description.trim(),
        location: perfForm.location.trim(),
        notes: perfForm.notes.trim() || null,
        created_by: user.id,
      });
      if (error) throw error;
      setPerfForm({
        activity_date: getTodayDateWib(),
        description: '',
        location: 'Jl. Gitar / Lingkungan RT 003',
        notes: '',
      });
      onNotify?.('Kegiatan berhasil dicatat ke Laporan Kinerja Bulanan RT.', 'success');
      await loadSecretariatData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menyimpan laporan kinerja.', 'error');
    }
  };

  const handleDeletePerfReport = async (id) => {
    try {
      const { error } = await supabase.from('performance_reports').delete().eq('id', id);
      if (error) throw error;
      onNotify?.('Baris laporan kinerja dihapus.', 'success');
      await loadSecretariatData();
    } catch (err) {
      onNotify?.(err.message || 'Gagal menghapus laporan kinerja.', 'error');
    }
  };

  // Update Resident Report (with official handler role, name & timestamp audit)
  const handleUpdateReport = async (reportId, status, adminResponse) => {
    try {
      const roleMeta = getRoleMeta(profile?.role);
      const { error } = await supabase
        .from('resident_reports')
        .update({
          status,
          admin_response: adminResponse?.trim() || null,
          responded_at: new Date().toISOString(),
          responded_by: user?.id || null,
          responded_by_name: profile?.full_name || 'Pengurus RT 003',
          responded_by_role: roleMeta.label,
        })
        .eq('id', reportId);
      if (error) throw error;
      onNotify?.('Tanggapan & status laporan warga berhasil disimpan.', 'success');
      await onReloadAdmin?.();
    } catch (err) {
      onNotify?.(err.message || 'Gagal memperbarui laporan.', 'error');
    }
  };

  const filteredAgenda = useMemo(() => {
    if (agendaCodeFilter === 'ALL') return officialLetters;
    return officialLetters.filter((l) => l.letter_code === agendaCodeFilter);
  }, [officialLetters, agendaCodeFilter]);

  const periodPerfReports = useMemo(
    () => perfReports.filter((r) => r.period_month === perfPeriod),
    [perfReports, perfPeriod]
  );

  const filteredReports = useMemo(() => {
    if (reportStatusFilter === 'all') return reports;
    return reports.filter((r) => r.status === reportStatusFilter);
  }, [reports, reportStatusFilter]);

  const isIndividualTemplate = [
    'surat_pengantar',
    'surat_keterangan',
    'surat_kematian',
  ].includes(letterForm.template_type);

  return (
    <div className="space-y-6">
      {/* Segmented Sub-tabs for Secretariat */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-2xs">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1">
          {perms.canManageLetters && (
            <>
              <button
                type="button"
                onClick={() => setInnerTab('permohonan')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  innerTab === 'permohonan'
                    ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                    : 'text-slate-600 hover:text-emerald-800'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Permohonan Surat ({letters.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setInnerTab('agenda')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  innerTab === 'agenda'
                    ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                    : 'text-slate-600 hover:text-emerald-800'
                }`}
              >
                <BookMarked className="h-3.5 w-3.5" />
                <span>Buku Agenda & Cetak ({officialLetters.length})</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setInnerTab('kinerja')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              innerTab === 'kinerja'
                ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                : 'text-slate-600 hover:text-emerald-800'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Laporan Kinerja RT</span>
          </button>

          <button
            type="button"
            onClick={() => setInnerTab('laporan')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
              innerTab === 'laporan'
                ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                : 'text-slate-600 hover:text-emerald-800'
            }`}
          >
            <MessageSquareWarning className="h-3.5 w-3.5" />
            <span>
              {perms.canManageAllReports
                ? `Tamu & Aspirasi (${reports.length})`
                : `Aspirasi & Saran (${reports.length})`}
            </span>
          </button>
        </div>

        {perms.canManageLetters && innerTab === 'agenda' && (
          <button
            type="button"
            onClick={() => openNewOfficialLetter('surat_pengantar')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-emerald-700 hover:to-teal-800"
          >
            <Plus className="h-4 w-4" />
            Buat Surat Resmi Baru
          </button>
        )}
      </div>

      {loadingExtra && (
        <p className="text-center text-xs text-slate-400">Memuat data kesekretariatan...</p>
      )}

      {/* ===================================================================
          SUBTAB 1: PERMOHONAN SURAT WARGA + AUTO NOMOR + PARAF + NOTIF KETUA RT
          =================================================================== */}
      {innerTab === 'permohonan' && perms.canManageLetters && (() => {
        const waitingTtdCount = letters.filter((l) => l.status === 'menunggu_ttd').length;
        const submittedCount = letters.filter((l) => l.status === 'diajukan').length;
        const filteredLetters =
          requestStatusFilter === 'all'
            ? letters
            : letters.filter((l) => l.status === requestStatusFilter);

        return (
          <div className="space-y-4">
            {/* Banner Notifikasi Ketua RT */}
            {waitingTtdCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-emerald-50/70 p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <BellRing className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-indigo-900">
                      {waitingTtdCount} Surat Sudah Diparaf Sekretaris — Menunggu TTD Ketua RT
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Setelah surat fisik ditandatangani &amp; distempel Ketua RT, tekan tombol{' '}
                      <strong>&ldquo;Tandai Sudah TTD Ketua RT (Selesai)&rdquo;</strong> agar status
                      di Portal Warga langsung terbarui.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setRequestStatusFilter(
                      requestStatusFilter === 'menunggu_ttd' ? 'all' : 'menunggu_ttd'
                    )
                  }
                  className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  {requestStatusFilter === 'menunggu_ttd'
                    ? 'Tampilkan Semua Surat'
                    : `Filter Menunggu TTD (${waitingTtdCount})`}
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Permohonan Surat Masuk dari Warga ({letters.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Alur: Cek biodata mandiri warga &amp; IPL → Auto Nomor &amp; Cetak PDF →
                    Paraf Sekretaris &amp; WA Ketua RT → TTD Ketua RT (Selesai).
                  </p>
                </div>

                {/* Filter Status */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: `Semua (${letters.length})` },
                    { id: 'diajukan', label: `Diajukan (${submittedCount})` },
                    { id: 'menunggu_ttd', label: `Menunggu TTD RT (${waitingTtdCount})` },
                    {
                      id: 'selesai',
                      label: `Selesai (${letters.filter((l) => l.status === 'selesai').length})`,
                    },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setRequestStatusFilter(chip.id)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        requestStatusFilter === chip.id
                          ? 'bg-emerald-700 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {filteredLetters.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
                    {letters.length === 0
                      ? 'Belum ada permohonan surat yang diajukan warga.'
                      : 'Tidak ada surat pada filter status ini.'}
                  </p>
                ) : (
                  filteredLetters.map((l) => (
                    <RequestLetterCard
                      key={l.id}
                      letter={l}
                      rtProfile={rtProfile}
                      household={l.household_id ? householdById.get(l.household_id) : null}
                      unpaidCount={l.household_id ? arrearsByHousehold.get(l.household_id) || 0 : 0}
                      onSuggestNumber={() => suggestNumberForRequest(l)}
                      onUpdate={handleUpdateLetterRequest}
                      onPrint={(num) => handlePrintRequest(l, num)}
                      onSaveAgenda={(num) => handleRecordRequestToAgenda(l, num)}
                      onNotify={onNotify}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===================================================================
          SUBTAB 2: BUKU AGENDA SURAT KELUAR & GENERATOR SURAT RESMI
          =================================================================== */}
      {innerTab === 'agenda' && perms.canManageLetters && (
        <div className="space-y-5">
          {/* Quick Template Shortcuts */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
              Buat Cepat Surat Resmi Berkop RT 003 / RW 06
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {Object.entries(LETTER_TEMPLATE_META).map(([key, meta]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => openNewOfficialLetter(key)}
                  className="flex flex-col items-start rounded-xl border border-emerald-200 bg-white p-3 text-left shadow-2xs transition hover:border-emerald-400 hover:bg-emerald-50"
                >
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${meta.badge}`}
                  >
                    {meta.code}
                  </span>
                  <span className="mt-1.5 text-xs font-bold text-slate-800">{meta.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Buku Agenda Surat Keluar RT 003 ({filteredAgenda.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Arsip terurut penomoran surat keluar — bisa dicetak ulang PDF kapan saja.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openOffsetModal(new Date().getFullYear())}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
                  title="Atur nomor surat terakhir dari buku manual saat migrasi pertengahan tahun"
                >
                  <Settings2 className="h-3.5 w-3.5 text-emerald-700" />
                  Atur Nomor Awal
                </button>
                <select
                  value={agendaCodeFilter}
                  onChange={(e) => setAgendaCodeFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="ALL">Semua Kode</option>
                  <option value="SP">SP — Surat Pengantar</option>
                  <option value="KET">KET — Surat Keterangan</option>
                  <option value="SE">SE — Surat Edaran</option>
                  <option value="UND">UND — Surat Undangan</option>
                  <option value="KEP">KEP — Surat Keputusan</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    exportAgendaLettersCsv(filteredAgenda);
                    onNotify?.('Buku Agenda Surat (Excel CSV) diunduh.', 'success');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Excel Agenda
                </button>
              </div>
            </div>

            {/* Live Next-Number Preview Strip for Current Year */}
            {(() => {
              const curYear = new Date().getFullYear();
              return (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11px]">
                  <span className="font-bold text-slate-500">
                    Nomor berikutnya ({curYear}):
                  </span>
                  {LETTER_CODES_META.map(({ code }) => {
                    const nextSeq = getNextSequenceForCode(
                      officialLetters,
                      code,
                      curYear,
                      numberOffsetsByYear
                    );
                    const padded = String(nextSeq).padStart(2, '0');
                    return (
                      <span
                        key={code}
                        className="rounded-md border border-emerald-200/80 bg-white px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-emerald-800"
                      >
                        {code}-{padded}
                      </span>
                    );
                  })}
                </div>
              );
            })()}

            {/* Mobile Cards (< md) */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredAgenda.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Belum ada surat resmi tercatat di Buku Agenda.
                </p>
              ) : (
                filteredAgenda.map((l) => {
                  const meta =
                    LETTER_TEMPLATE_META[l.template_type] ||
                    LETTER_TEMPLATE_META.surat_pengantar;
                  return (
                    <div
                      key={l.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${meta.badge}`}
                        >
                          {l.letter_code} • {meta.label}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {formatDate(l.letter_date)}
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-xs font-bold text-emerald-800">
                        {l.letter_number}
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-slate-900">{l.subject}</p>
                      {l.recipient_name && (
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          Kepada/Pemohon: <strong>{l.recipient_name}</strong>
                          {l.recipient_address ? ` (${l.recipient_address})` : ''}
                        </p>
                      )}
                      <div className="mt-3 flex items-center gap-1.5 border-t border-slate-200/70 pt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            printOfficialLetterPdf({ letter: l, rtProfile, officials })
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-700 py-2 font-bold text-white"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Cetak PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditOfficialLetter(l)}
                          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOfficialLetter(l)}
                          className="rounded-xl border border-slate-200 bg-white p-2 text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop & Tablet Table (>= md) */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                    <th className="px-3 py-2.5">Nomor & Tanggal</th>
                    <th className="px-3 py-2.5">Jenis</th>
                    <th className="px-3 py-2.5">Perihal / Keperluan</th>
                    <th className="px-3 py-2.5">Pemohon / Sasaran</th>
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAgenda.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Belum ada surat resmi tercatat di Buku Agenda.
                      </td>
                    </tr>
                  ) : (
                    filteredAgenda.map((l) => {
                      const meta =
                        LETTER_TEMPLATE_META[l.template_type] ||
                        LETTER_TEMPLATE_META.surat_pengantar;
                      return (
                        <tr key={l.id} className="hover:bg-emerald-50/30">
                          <td className="whitespace-nowrap px-3 py-3">
                            <p className="font-mono font-bold text-emerald-800">
                              {l.letter_number}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatDate(l.letter_date)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-semibold text-slate-800">{l.subject}</td>
                          <td className="px-3 py-3 text-slate-600">
                            <p className="font-semibold text-slate-800">
                              {l.recipient_name || '-'}
                            </p>
                            {l.recipient_address && (
                              <p className="text-[11px] text-slate-400">
                                {l.recipient_address}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  printOfficialLetterPdf({ letter: l, rtProfile, officials })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white hover:bg-emerald-800"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                Cetak PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditOfficialLetter(l)}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-emerald-50"
                                title="Edit"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteOfficialLetter(l)}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Hapus"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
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
      )}

      {/* ===================================================================
          SUBTAB 3: LAPORAN KINERJA BULANAN PENGURUS RT (FORMAT KECAMATAN)
          =================================================================== */}
      {innerTab === 'kinerja' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddPerfReport}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5"
          >
            <h2 className="text-base font-extrabold text-slate-900">
              Catat Kegiatan Laporan Kinerja RT
            </h2>
            <p className="text-xs text-slate-500">
              Untuk laporan kinerja bulanan ke Kelurahan/Kecamatan Cipondoh (dapat diisi
              Ketua RT, Sekretaris, dan Bidang/Seksi Kegiatan).
            </p>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Tanggal Kegiatan *
              </label>
              <input
                type="date"
                required
                value={perfForm.activity_date}
                onChange={(e) => setPerfForm({ ...perfForm, activity_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Uraian Kegiatan (Masalah dan Solusi) *
              </label>
              <textarea
                rows={3}
                required
                value={perfForm.description}
                onChange={(e) => setPerfForm({ ...perfForm, description: e.target.value })}
                placeholder="Contoh: Pertemuan Warga & Halal Bihalal / Kerja Bakti / Pengajian / Tahlilan..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Lokasi / Alamat *
              </label>
              <input
                type="text"
                required
                value={perfForm.location}
                onChange={(e) => setPerfForm({ ...perfForm, location: e.target.value })}
                placeholder="Jl. Gitar Blok E/09"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Keterangan / Dokumentasi (Opsional)
              </label>
              <input
                type="text"
                value={perfForm.notes}
                onChange={(e) => setPerfForm({ ...perfForm, notes: e.target.value })}
                placeholder="Contoh: Terlaksana lancar, dihadiri 35 warga"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Simpan ke Laporan Kinerja
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Laporan Kinerja Bulan {formatPeriodMonth(perfPeriod)}
                </h2>
                <p className="text-xs text-slate-500">
                  Format resmi Kecamatan Cipondoh Kota Tangerang ({periodPerfReports.length}{' '}
                  kegiatan)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={perfPeriod}
                  onChange={(e) => setPerfPeriod(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={() => exportPerformanceReportCsv(periodPerfReports, perfPeriod)}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      printPerformanceReportPdf({
                        reports: periodPerfReports,
                        periodMonth: perfPeriod,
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

            <div className="mt-4 divide-y divide-slate-100">
              {periodPerfReports.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  Belum ada kegiatan tercatat pada {formatPeriodMonth(perfPeriod)}.
                </p>
              ) : (
                periodPerfReports.map((r, i) => (
                  <div key={r.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-bold text-emerald-800">
                        {i + 1}. {formatDate(r.activity_date)} • {r.location}
                      </p>
                      <p className="mt-1 text-sm text-slate-800">{r.description}</p>
                      {r.notes && <p className="mt-0.5 text-slate-500">Ket: {r.notes}</p>}
                    </div>
                    {perms.canManageLetters && (
                      <button
                        type="button"
                        onClick={() => handleDeletePerfReport(r.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          SUBTAB 4: LAPORAN TAMU, WARGA BARU, PENGADUAN & ASPIRASI
          =================================================================== */}
      {innerTab === 'laporan' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {perms.canManageAllReports
                  ? `Laporan Tamu, Warga Baru & Aspirasi (${filteredReports.length})`
                  : `Aspirasi & Pengaduan Lingkungan (${filteredReports.length})`}
              </h2>
              <p className="text-xs text-slate-500">
                {perms.canManageAllReports
                  ? 'Kelola laporan wajib lapor tamu >1×24 jam, warga baru, pengaduan & usulan warga.'
                  : 'Khusus aspirasi & pengaduan kegiatan lingkungan RT 003.'}
              </p>
            </div>
            <select
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">Semua Status</option>
              <option value="baru">Baru Masuk</option>
              <option value="ditinjau">Sedang Ditinjau</option>
              <option value="selesai">Selesai</option>
            </select>
          </div>

          <div className="mt-4 space-y-4">
            {filteredReports.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">
                Belum ada laporan masuk pada filter ini.
              </p>
            ) : (
              filteredReports.map((r) => (
                <ReportAdminCard
                  key={r.id}
                  report={r}
                  household={r.household_id ? householdById.get(r.household_id) : null}
                  onUpdate={handleUpdateReport}
                  onNotify={onNotify}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: BUAT / EDIT SURAT RESMI RT 003 (6 TEMPLATE)
          =================================================================== */}
      {letterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-4 text-white">
              <div>
                <h3 className="text-base font-extrabold">
                  {editingLetterId ? 'Edit Surat Resmi RT 003' : 'Buat Surat Resmi Berkop RT 003'}
                </h3>
                <p className="text-xs text-emerald-100">
                  Tersimpan di Buku Agenda & langsung siap cetak PDF resmi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLetterModalOpen(false)}
                className="rounded-lg p-1 text-emerald-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOfficialLetter} className="space-y-4 p-6 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Template Surat *</label>
                  <select
                    value={letterForm.template_type}
                    onChange={(e) => {
                      const nextTpl = e.target.value;
                      const code = LETTER_TEMPLATE_META[nextTpl]?.code || 'SP';
                      const year = Number(letterForm.letter_date.slice(0, 4));
                      const seq = getNextSequenceForCode(
                        officialLetters,
                        code,
                        year,
                        numberOffsetsByYear
                      );
                      setLetterForm((prev) => ({
                        ...prev,
                        template_type: nextTpl,
                        letter_number: editingLetterId
                          ? prev.letter_number
                          : buildOfficialLetterNumber(code, seq, prev.letter_date),
                      }));
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                  >
                    {Object.entries(LETTER_TEMPLATE_META).map(([k, m]) => (
                      <option key={k} value={k}>
                        [{m.code}] {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tanggal Surat *</label>
                  <input
                    type="date"
                    required
                    value={letterForm.letter_date}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      const code = LETTER_TEMPLATE_META[letterForm.template_type]?.code || 'SP';
                      const year = Number(nextDate.slice(0, 4));
                      const seq = getNextSequenceForCode(
                        officialLetters,
                        code,
                        year,
                        numberOffsetsByYear
                      );
                      setLetterForm((prev) => ({
                        ...prev,
                        letter_date: nextDate,
                        letter_number: editingLetterId
                          ? prev.letter_number
                          : buildOfficialLetterNumber(code, seq, nextDate),
                      }));
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nomor Surat *</label>
                  <input
                    type="text"
                    required
                    value={letterForm.letter_number}
                    onChange={(e) =>
                      setLetterForm({ ...letterForm, letter_number: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm font-bold text-emerald-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Perihal / Judul Surat *
                  </label>
                  <input
                    type="text"
                    required
                    value={letterForm.subject}
                    onChange={(e) => setLetterForm({ ...letterForm, subject: e.target.value })}
                    placeholder="Contoh: Surat Pengantar KTP / Pertemuan Warga"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Prefill from KK Member when individual letter */}
              {isIndividualTemplate && allMembers.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <label className="mb-1 block font-bold text-emerald-900">
                    Isi Otomatis Biodata dari Data KK RT 003 (Opsional):
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => handleSelectMemberPrefill(e.target.value)}
                    className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">-- Pilih nama warga dari Data KK --</option>
                    {allMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({m.households?.house_code || '-'}) — {m.nik || 'tanpa NIK'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {isIndividualTemplate ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Nama Warga / Jenazah *
                    </label>
                    <input
                      type="text"
                      required
                      value={letterForm.recipient_name}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, recipient_name: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">NIK / No. KTP</label>
                    <input
                      type="text"
                      value={letterForm.recipient_nik}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, recipient_nik: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Jenis Kelamin</label>
                    <select
                      value={letterForm.recipient_gender}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, recipient_gender: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    >
                      <option value="Laki-Laki">Laki-Laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Tempat, Tanggal Lahir
                    </label>
                    <input
                      type="text"
                      value={letterForm.recipient_birth_info}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, recipient_birth_info: e.target.value })
                      }
                      placeholder="Tangerang, 17 Agustus 1985"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Agama</label>
                    <input
                      type="text"
                      value={letterForm.recipient_religion}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, recipient_religion: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Pekerjaan</label>
                    <input
                      type="text"
                      value={letterForm.recipient_occupation}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, recipient_occupation: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-bold text-slate-700">
                      Alamat Blok / Jalan di RT 003
                    </label>
                    <input
                      type="text"
                      value={letterForm.recipient_address}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, recipient_address: e.target.value })
                      }
                      placeholder="Jl. Gitar Blok E/09"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Kepada / Yth. (Sasaran Surat)
                  </label>
                  <input
                    type="text"
                    value={letterForm.recipient_name}
                    onChange={(e) =>
                      setLetterForm({ ...letterForm, recipient_name: e.target.value })
                    }
                    placeholder="Bapak/Ibu Warga RT 003"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              )}

              {/* Extra Fields for Surat Keterangan (Umum vs Belum Menikah / Janda / Duda) */}
              {letterForm.template_type === 'surat_keterangan' && (() => {
                const selectedMarital =
                  MARITAL_CERT_VARIANTS.find(
                    (v) => v.value === letterForm.marital_cert_variant
                  ) || MARITAL_CERT_VARIANTS[0];
                return (
                  <div className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
                    <div>
                      <label className="mb-1 block font-bold text-teal-950">
                        Sub-Format Surat Keterangan
                      </label>
                      <select
                        value={letterForm.cert_subtype}
                        onChange={(e) =>
                          setLetterForm({ ...letterForm, cert_subtype: e.target.value })
                        }
                        className="w-full rounded-xl border border-teal-200 bg-white px-3 py-2 text-sm font-semibold"
                      >
                        <option value="umum">Surat Keterangan Umum / Domisili</option>
                        <option value="belum_menikah">
                          Surat Keterangan Belum Menikah / Janda / Duda (Template KET-04)
                        </option>
                      </select>
                    </div>

                    {letterForm.cert_subtype === 'belum_menikah' && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block font-bold text-slate-700">
                            Status Pernikahan yang Diterangkan
                          </label>
                          <select
                            value={letterForm.marital_cert_variant}
                            onChange={(e) =>
                              setLetterForm({
                                ...letterForm,
                                marital_cert_variant: e.target.value,
                              })
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          >
                            {MARITAL_CERT_VARIANTS.map((v) => (
                              <option key={v.value} value={v.value}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedMarital.needsSpouse && (
                          <>
                            <div>
                              <label className="mb-1 block font-bold text-slate-700">
                                {selectedMarital.spouseLabel}
                              </label>
                              <input
                                type="text"
                                value={letterForm.spouse_name}
                                onChange={(e) =>
                                  setLetterForm({
                                    ...letterForm,
                                    spouse_name: e.target.value,
                                  })
                                }
                                placeholder="Agus Dumadi bin Soepardi Kartodidjoyo"
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block font-bold text-slate-700">
                                {selectedMarital.dateLabel}
                              </label>
                              <input
                                type="date"
                                value={letterForm.spouse_event_date}
                                onChange={(e) =>
                                  setLetterForm({
                                    ...letterForm,
                                    spouse_event_date: e.target.value,
                                  })
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                              />
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Extra Fields for Surat Keterangan Kematian */}
              {letterForm.template_type === 'surat_kematian' && (
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Tanggal Meninggal
                    </label>
                    <input
                      type="date"
                      value={letterForm.death_date}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, death_date: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Waktu Meninggal
                    </label>
                    <input
                      type="text"
                      value={letterForm.death_time}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, death_time: e.target.value })
                      }
                      placeholder="Pukul 06.16 WIB"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Tempat Meninggal
                    </label>
                    <input
                      type="text"
                      value={letterForm.death_place}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, death_place: e.target.value })
                      }
                      placeholder="RSUD Kota Tangerang / Rumah"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Penyebab</label>
                    <input
                      type="text"
                      value={letterForm.death_cause}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, death_cause: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Nomor SUKET Kematian Rumah Sakit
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
                      placeholder="3671208/073/12941 IPJ RSUD-KT/XI/2026 (atau -)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">
                      Tanggal SUKET Rumah Sakit (Opsional)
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
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Extra Fields for Surat Undangan */}
              {letterForm.template_type === 'surat_undangan' && (
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-amber-950">Tanggal Acara</label>
                    <input
                      type="date"
                      value={letterForm.event_date}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, event_date: e.target.value })
                      }
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-amber-950">Waktu Acara</label>
                    <input
                      type="text"
                      value={letterForm.event_time}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, event_time: e.target.value })
                      }
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-bold text-amber-950">Tempat Acara</label>
                    <input
                      type="text"
                      value={letterForm.event_place}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, event_place: e.target.value })
                      }
                      placeholder="Fasos RT 003 (Sebelah Jl. Gitar Blok F/14)"
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-bold text-amber-950">
                      Susunan Agenda (pisahkan baris)
                    </label>
                    <textarea
                      rows={3}
                      value={letterForm.event_agenda}
                      onChange={(e) =>
                        setLetterForm({ ...letterForm, event_agenda: e.target.value })
                      }
                      placeholder={'1. Silaturahmi warga\n2. Laporan kas RT\n3. Pembahasan program kerja'}
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {letterForm.template_type !== 'surat_kematian' && (
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    {letterForm.template_type === 'surat_pengantar'
                      ? 'Keperluan Surat Pengantar *'
                      : 'Isi / Uraian Surat *'}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={letterForm.content}
                    onChange={(e) => setLetterForm({ ...letterForm, content: e.target.value })}
                    placeholder="Tuliskan keperluan atau isi surat resmi..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setLetterModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingLetter}
                  className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {savingLetter ? 'Menyimpan...' : 'Simpan ke Buku Agenda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================
          MODAL: PENGATURAN NOMOR AWAL SURAT (MIGRASI PERTENGAHAN TAHUN)
          =================================================================== */}
      {offsetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-900 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                  <Settings2 className="h-4 w-4 text-emerald-200" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">
                    Atur Nomor Awal Surat (Migrasi Manual)
                  </h3>
                  <p className="text-[11px] text-emerald-100">
                    Masukkan nomor terakhir yang sudah terbit manual agar penomoran web langsung
                    menyambung.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOffsetModalOpen(false)}
                className="rounded-lg p-1 text-emerald-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOffsets} className="space-y-4 p-6 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <label className="font-bold text-slate-700">Tahun Buku Penomoran:</label>
                <select
                  value={offsetYear}
                  onChange={(e) => {
                    const yr = Number(e.target.value);
                    const existing = numberOffsetsByYear[String(yr)] || {};
                    setOffsetYear(yr);
                    setOffsetForm({
                      SP: Number(existing.SP || 0),
                      KET: Number(existing.KET || 0),
                      SE: Number(existing.SE || 0),
                      UND: Number(existing.UND || 0),
                      KEP: Number(existing.KEP || 0),
                    });
                    setOffsetNotes(existing._notes || '');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-extrabold text-emerald-800"
                >
                  {[
                    new Date().getFullYear() - 1,
                    new Date().getFullYear(),
                    new Date().getFullYear() + 1,
                  ].map((yr) => (
                    <option key={yr} value={yr}>
                      Tahun {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5">
                {LETTER_CODES_META.map(({ code, label }) => {
                  const previewOffsets = {
                    ...numberOffsetsByYear,
                    [String(offsetYear)]: offsetForm,
                  };
                  const nextSeq = getNextSequenceForCode(
                    officialLetters,
                    code,
                    offsetYear,
                    previewOffsets
                  );
                  const previewDate = `${offsetYear}-${String(
                    new Date().getMonth() + 1
                  ).padStart(2, '0')}-01`;
                  const previewNum = buildOfficialLetterNumber(code, nextSeq, previewDate);

                  return (
                    <div
                      key={code}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10.5px] font-extrabold text-emerald-900">
                            {code}
                          </span>
                          <span className="truncate font-bold text-slate-800">{label}</span>
                        </div>
                        <p className="mt-1 font-mono text-[10.5px] text-teal-700">
                          Berikutnya di web: <strong>{previewNum}</strong>
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Terakhir manual:
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={9999}
                          value={offsetForm[code]}
                          onChange={(e) =>
                            setOffsetForm({
                              ...offsetForm,
                              [code]: Math.max(0, Number(e.target.value || 0)),
                            })
                          }
                          className="h-9 w-20 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-center font-mono text-sm font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Catatan Migrasi (Opsional)
                </label>
                <input
                  type="text"
                  value={offsetNotes}
                  onChange={(e) => setOffsetNotes(e.target.value)}
                  placeholder="Contoh: Migrasi dari buku agenda manual per Desember 2026"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <p className="rounded-xl bg-emerald-50/70 px-3 py-2 text-[11px] leading-relaxed text-emerald-900 ring-1 ring-emerald-200/70">
                <strong>Catatan Otomatis:</strong> Sistem selalu mengambil angka terbesar antara
                <em> Nomor Terakhir Manual</em> dan <em>Buku Agenda Web</em> lalu menambahkan +1.
                Saat memasuki tahun baru (nilai 0), seluruh kode otomatis reset kembali ke{' '}
                <strong>01</strong>.
              </p>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setOffsetModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingOffsets}
                  className="rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {savingOffsets ? 'Menyimpan...' : `Simpan Pengaturan ${offsetYear}`}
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
            onNotify?.(err.message || 'Gagal menghapus surat.', 'error');
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}

function RequestLetterCard({
  letter,
  rtProfile,
  household,
  unpaidCount,
  onSuggestNumber,
  onUpdate,
  onPrint,
  onSaveAgenda,
  onNotify,
}) {
  const [status, setStatus] = useState(letter.status);
  const [letterNumber, setLetterNumber] = useState(letter.letter_number || '');
  const [notes, setNotes] = useState(letter.admin_notes || '');
  const [handoverMode, setHandoverMode] = useState(letter.handover_mode || '');

  useEffect(() => {
    setStatus(letter.status);
    setLetterNumber(letter.letter_number || '');
    setNotes(letter.admin_notes || '');
    setHandoverMode(letter.handover_mode || '');
  }, [letter.status, letter.letter_number, letter.admin_notes, letter.handover_mode]);

  const meta = LETTER_STATUS_META[letter.status] || LETTER_STATUS_META.diajukan;
  const d = letter.applicant_details || {};
  const hasSelfBiodata = Boolean(d.nik || d.birth_info || d.occupation || d.gender);
  const citizenPhone = d.phone || household?.phone || '';
  const ketuaPhone = rtProfile?.phone_ketua || '0812-8853-0574';

  const iplSummaryText =
    unpaidCount >= 3
      ? `Menunggak ${unpaidCount} bulan (Perlu perhatian ART Pasal 5)`
      : unpaidCount > 0
      ? `Belum bayar ${unpaidCount} bulan`
      : 'Tertib / Lancar';

  const handoverTextForKetua =
    handoverMode === 'ambil_bawa_ketua'
      ? 'Warga akan mengambil cetakan surat yang sudah diparaf di Blok F/14 untuk mohon tanda tangan & stempel Bapak di Blok E/11.'
      : 'Surat yang sudah diparaf akan saya antar/koordinasikan untuk mohon tanda tangan & stempel Bapak.';

  const waToKetuaUrl = formatWhatsAppLink(
    ketuaPhone,
    `Assalamu'alaikum Pak Ketua RT,\n\nIzin menyampaikan permohonan surat warga berikut telah diverifikasi, diberi nomor, dicetak, dan diparaf Sekretaris:\n• Nomor Surat: ${
      letterNumber || '(belum diisi)'
    }\n• Jenis Surat: ${letter.letter_type}\n• Pemohon: ${letter.applicant_name} (${
      letter.house_address
    })\n• Keperluan: ${letter.purpose}\n• Status IPL: ${iplSummaryText}\n\n${handoverTextForKetua}\n\nSetelah ditandatangani, mohon berkenan menekan "Tandai Sudah TTD Ketua RT (Selesai)" di Portal RT:\nhttps://rt003.github.io/website-rt/#admin\n\nTerima kasih Pak.`
  );

  const waToCitizenUrl = citizenPhone
    ? formatWhatsAppLink(
        citizenPhone,
        status === 'selesai'
          ? `Assalamu'alaikum Bapak/Ibu ${letter.applicant_name},\n\nKami informasikan bahwa *${
              letter.letter_type
            }* (Nomor: *${
              letterNumber || '-'
            }*) telah selesai ditandatangani Ketua RT 003 / RW 06 dan siap diambil.\n\n${
              notes
                ? `Catatan Pengurus: ${notes}\n\n`
                : 'Silakan hubungi Sekretaris RT (Blok F/14) atau Ketua RT (Blok E/11) untuk pengambilan surat fisik.\n\n'
            }Terima kasih.\nPengurus RT 003 / RW 06 Taman Cipondoh Permai`
          : `Assalamu'alaikum Bapak/Ibu ${letter.applicant_name},\n\nTerkait permohonan *${
              letter.letter_type
            }* (Nomor: *${
              letterNumber || '-'
            }*), surat telah diverifikasi, dicetak, dan diparaf oleh Sekretaris RT.\n\n${
              notes ||
              'Saat ini surat memasuki tahap penandatanganan & stempel oleh Ketua RT (Blok E/11).'
            }\n\nTerima kasih.\nSekretaris RT 003 / RW 06 Taman Cipondoh Permai`
      )
    : null;

  const applyPresetAmbilBawaKetua = () => {
    const nextNum = letterNumber || onSuggestNumber();
    setLetterNumber(nextNum);
    setStatus('menunggu_ttd');
    setHandoverMode('ambil_bawa_ketua');
    setNotes(
      'Cetakan surat yang sudah diparaf dapat diambil di rumah Sekretaris (Blok F/14) untuk dimintakan tanda tangan & stempel Ketua RT (Blok E/11). Kami sudah mengabari Pak Ketua RT.'
    );
  };

  const applyPresetDiurusPengurus = () => {
    const nextNum = letterNumber || onSuggestNumber();
    setLetterNumber(nextNum);
    setStatus('menunggu_ttd');
    setHandoverMode('diurus_pengurus');
    setNotes(
      'Surat telah dicetak & diparaf Sekretaris dan sedang kami koordinasikan penandatanganannya ke Ketua RT. Akan kami kabari kembali segera setelah siap diambil.'
    );
  };

  return (
    <div
      className={`rounded-2xl border p-4 text-xs transition ${
        letter.status === 'menunggu_ttd'
          ? 'border-indigo-200 bg-indigo-50/30'
          : 'border-slate-200 bg-slate-50/40'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold text-slate-900">{letter.letter_type}</p>
          <p className="text-slate-600">
            Pemohon: <strong>{letter.applicant_name}</strong> ({letter.house_address}) •{' '}
            {formatDate(letter.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {unpaidCount >= 3 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
              <AlertTriangle className="h-3 w-3" />
              Tunggakan IPL {unpaidCount} Bln (ART Psl 5)
            </span>
          ) : unpaidCount > 0 ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              IPL Belum Bayar: {unpaidCount} bln
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              IPL Tertib
            </span>
          )}
          <span className={`rounded-full border px-2.5 py-0.5 font-bold ${meta.badge}`}>
            {meta.label}
          </span>
        </div>
      </div>

      {/* Ringkasan Biodata Mandiri Isian Warga */}
      {hasSelfBiodata && (
        <div className="mt-2.5 rounded-xl border border-emerald-100 bg-white p-3">
          <p className="mb-1.5 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
            <UserCheck className="h-3.5 w-3.5" />
            Biodata Mandiri Isian Warga (Otomatis Masuk Cetakan PDF)
          </p>
          <div className="grid grid-cols-1 gap-x-4 gap-y-1 text-[11px] text-slate-700 sm:grid-cols-2 lg:grid-cols-3">
            <p>
              <span className="text-slate-400">NIK:</span>{' '}
              <strong className="font-mono">{d.nik ? maskNik(d.nik) : '-'}</strong>
            </p>
            <p>
              <span className="text-slate-400">JK / Agama:</span>{' '}
              <strong>
                {d.gender || '-'} • {d.religion || 'Islam'}
              </strong>
            </p>
            <p>
              <span className="text-slate-400">TTL:</span>{' '}
              <strong>{d.birth_info || '-'}</strong>
            </p>
            <p>
              <span className="text-slate-400">Pekerjaan:</span>{' '}
              <strong>{d.occupation || '-'}</strong>
            </p>
            <p>
              <span className="text-slate-400">WA Pemohon:</span>{' '}
              <strong>{citizenPhone || '-'}</strong>
            </p>
            {d.marital_cert_variant && (
              <p className="text-teal-800 sm:col-span-2">
                <span className="text-teal-600">Status Surat:</span>{' '}
                <strong>
                  {MARITAL_CERT_VARIANTS.find((v) => v.value === d.marital_cert_variant)?.label ||
                    d.marital_cert_variant}
                  {d.spouse_name ? ` • ${d.spouse_name}` : ''}
                  {d.spouse_event_date ? ` (${formatDate(d.spouse_event_date)})` : ''}
                </strong>
              </p>
            )}
            {d.death_date && (
              <p className="text-rose-800 sm:col-span-2">
                <span className="text-rose-500">Wafat:</span>{' '}
                <strong>
                  {formatDate(d.death_date)} {d.death_time ? `(${d.death_time})` : ''} •{' '}
                  {d.death_place || '-'} ({d.death_cause || '-'})
                  {d.death_suket_number ? ` • SUKET RS: ${d.death_suket_number}` : ''}
                </strong>
              </p>
            )}
          </div>
        </div>
      )}

      <p className="mt-2 rounded-xl bg-white p-3 text-sm text-slate-700 ring-1 ring-slate-100">
        <span className="text-xs font-bold text-slate-400">Keperluan: </span>
        {letter.purpose}
      </p>

      {/* Berkas Dasar Verifikasi Sekretaris (Scan KK Rumah + Lampiran Pengajuan Privat) */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-sky-100 bg-sky-50/50 px-3 py-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-900">
          <Paperclip className="h-3.5 w-3.5 text-sky-700" />
          Berkas Verifikasi:
        </span>

        {household?.kk_document_path ? (
          <button
            type="button"
            onClick={async () => {
              try {
                await openKkDocument(household.kk_document_path);
              } catch (err) {
                onNotify?.(err.message || 'Gagal membuka Scan KK rumah.', 'error');
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 shadow-2xs hover:bg-emerald-50"
          >
            <FileImage className="h-3.5 w-3.5 text-emerald-600" />
            Lihat Scan KK Rumah
            <ExternalLink className="h-3 w-3" />
          </button>
        ) : (
          <span className="rounded-lg bg-white/80 px-2 py-0.5 text-[10.5px] font-semibold text-slate-400 ring-1 ring-slate-200">
            Scan KK Rumah belum ada
          </span>
        )}

        {Array.isArray(letter.attachments) && letter.attachments.length > 0 ? (
          letter.attachments.map((att, idx) => (
            <button
              key={att.path || idx}
              type="button"
              onClick={async () => {
                try {
                  await openLetterAttachment(att.path);
                } catch (err) {
                  onNotify?.(err.message || 'Gagal membuka berkas lampiran.', 'error');
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-800 shadow-2xs hover:bg-sky-50"
            >
              <Paperclip className="h-3 w-3 text-sky-600" />
              <span className="max-w-[180px] truncate">
                {att.label || `Lampiran ${idx + 1}`}
              </span>
              {att.size ? (
                <span className="text-[10px] font-normal text-slate-400">
                  ({Math.max(1, Math.round(att.size / 1024))} KB)
                </span>
              ) : null}
              <ExternalLink className="h-3 w-3" />
            </button>
          ))
        ) : (
          <span className="text-[10.5px] text-slate-500">
            • Tidak ada lampiran tambahan pada pengajuan ini
          </span>
        )}
      </div>

      {/* Form Status, Nomor Surat & Catatan */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold sm:col-span-4"
        >
          <option value="diajukan">1. Diajukan Warga</option>
          <option value="diproses">2. Diproses Sekretaris</option>
          <option value="menunggu_ttd">3. Diparaf Sekretaris (Menunggu TTD Ketua RT)</option>
          <option value="selesai">4. Selesai (Sudah TTD Ketua RT)</option>
          <option value="ditolak">Ditolak / Perlu Perbaikan</option>
        </select>

        <div className="flex gap-1.5 sm:col-span-4">
          <input
            type="text"
            value={letterNumber}
            onChange={(e) => setLetterNumber(e.target.value)}
            placeholder="Nomor Surat (mis: SP-01/RT.003/RW.06/XII/2026)"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => setLetterNumber(onSuggestNumber())}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 font-bold text-emerald-800 hover:bg-emerald-100"
            title="Buat Nomor Surat Otomatis RT 003"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Auto
          </button>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Catatan untuk warga..."
          className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 sm:col-span-4"
        />
      </div>

      {/* 2 Tombol Catatan Cepat Paraf Sekretaris (Fleksibel) */}
      {letter.status !== 'selesai' && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-xl bg-white/90 px-3 py-2 ring-1 ring-slate-200/80">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <PenTool className="h-3 w-3 text-indigo-600" />
            Catatan Cepat Paraf Sekretaris:
          </span>
          <button
            type="button"
            onClick={applyPresetAmbilBawaKetua}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              handoverMode === 'ambil_bawa_ketua'
                ? 'border-indigo-400 bg-indigo-100 text-indigo-900'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
            }`}
          >
            Opsi 1: Warga Ambil di Blok F/14 → TTD Ketua RT (E/11)
          </button>
          <button
            type="button"
            onClick={applyPresetDiurusPengurus}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              handoverMode === 'diurus_pengurus'
                ? 'border-indigo-400 bg-indigo-100 text-indigo-900'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
            }`}
          >
            Opsi 2: Diuruskan Pengurus ke Ketua RT (Berduka/Lansia/Non-Urgent)
          </button>
        </div>
      )}

      {/* Aksi Cetak, Agenda, Notif WA & Simpan */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {waToKetuaUrl && (
            <a
              href={waToKetuaUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-bold text-indigo-800 hover:bg-indigo-100"
              title="Kirim notifikasi WhatsApp ke Ketua RT bahwa surat sudah dicetak & diparaf Sekretaris"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Notif WA Ketua RT
            </a>
          )}
          {waToCitizenUrl && (
            <a
              href={waToCitizenUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-bold text-emerald-800 hover:bg-emerald-100"
              title="Kabari warga melalui WhatsApp"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Kabari Warga via WA
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPrint(letterNumber)}
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 font-bold text-emerald-800 hover:bg-emerald-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak PDF Resmi
          </button>
          <button
            type="button"
            onClick={() => onSaveAgenda(letterNumber)}
            className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 font-bold text-sky-800 hover:bg-sky-100"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Catat ke Agenda
          </button>
          {letter.status === 'menunggu_ttd' && (
            <button
              type="button"
              onClick={() =>
                onUpdate(
                  letter.id,
                  'selesai',
                  letterNumber,
                  notes ||
                    'Surat telah ditandatangani & distempel Ketua RT 003 / RW 06 dan selesai diproses.',
                  handoverMode
                )
              }
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Tandai Sudah TTD Ketua RT (Selesai)
            </button>
          )}
          <button
            type="button"
            onClick={() => onUpdate(letter.id, status, letterNumber, notes, handoverMode)}
            className="rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
          >
            Simpan Status
          </button>
        </div>
      </div>
    </div>
  );
}

function ReportAdminCard({ report, household, onUpdate, onNotify }) {
  const [status, setStatus] = useState(report.status);
  const [response, setResponse] = useState(report.admin_response || '');

  useEffect(() => {
    setStatus(report.status);
    setResponse(report.admin_response || '');
  }, [report.status, report.admin_response]);

  const meta = REPORT_STATUS_META[report.status] || REPORT_STATUS_META.baru;
  const isWajibLapor = ['tamu_menginap', 'warga_baru', 'pekerja_art', 'warga_pindah'].includes(
    report.report_type
  );

  const quickReplyPresets = isWajibLapor
    ? [
        {
          label: '✓ Sudah Dicatat di Buku RT (Selesai)',
          nextStatus: 'selesai',
          text:
            'Terima kasih atas laporannya sesuai ART RT 003 / RW 06. Data tamu/warga/pekerja beserta lampiran identitas sudah kami catat dalam administrasi RT dan kami koordinasikan untuk keamanan lingkungan.',
        },
        {
          label: '👁️ Sudah Dibaca & Sedang Diperiksa',
          nextStatus: 'ditinjau',
          text:
            'Terima kasih, laporan Anda sudah kami terima dan sedang dalam pemeriksaan kelengkapan oleh Pengurus RT 003.',
        },
      ]
    : [
        {
          label: '🔍 Dibaca & Sedang Ditindaklanjuti',
          nextStatus: 'ditinjau',
          text:
            'Terima kasih atas laporan/masukan Anda. Laporan sudah kami baca dan sedang dikoordinasikan oleh Pengurus RT / Seksi Kegiatan untuk tindak lanjut di lapangan.',
        },
        {
          label: '✓ Selesai Ditangani',
          nextStatus: 'selesai',
          text:
            'Terima kasih atas kepedulian Anda terhadap lingkungan RT 003 / RW 06. Laporan/pengaduan ini telah selesai kami tindak lanjuti. Mohon konfirmasi jika masih ada hal yang perlu diperhatikan.',
        },
      ];

  const citizenPhone = household?.phone || '';
  const statusLabel = REPORT_STATUS_META[status]?.label || status;
  const waCitizenUrl = citizenPhone
    ? formatWhatsAppLink(
        citizenPhone,
        `Assalamu'alaikum Bapak/Ibu ${report.reporter_name},\n\nTerima kasih atas laporan Anda di Portal RT 003 / RW 06:\n• Kategori: ${
          REPORT_TYPE_LABELS[report.report_type] || report.report_type
        }\n• Perihal: ${report.subject}\n• Status: *${statusLabel}*\n\nTanggapan Pengurus RT:\n${
          response.trim() ||
          'Laporan Anda telah kami terima, baca, dan catat untuk tindak lanjut pengurus.'
        }\n\nPantau riwayatnya di Portal Warga: https://rt003.github.io/website-rt/#portal\n\nTerima kasih.\nPengurus RT 003 / RW 06 Taman Cipondoh Permai`
      )
    : null;

  return (
    <div
      className={`rounded-2xl border p-4 text-xs ${
        report.citizen_feedback_status === 'perlu_tindak_lanjut'
          ? 'border-amber-300 bg-amber-50/30'
          : 'border-slate-200 bg-slate-50/40'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="inline-flex rounded-md bg-teal-50 px-2 py-0.5 text-[10.5px] font-extrabold text-teal-800 ring-1 ring-teal-200/70">
            {REPORT_TYPE_LABELS[report.report_type] || report.report_type}
          </span>
          <p className="mt-1 text-sm font-extrabold text-slate-900">{report.subject}</p>
          <p className="text-slate-500">
            Pelapor: <strong>{report.reporter_name}</strong> ({report.house_address}) •{' '}
            {formatDate(report.created_at)}
            {report.start_date ? ` • Periode: ${formatDate(report.start_date)}` : ''}
            {report.end_date ? ` s.d. ${formatDate(report.end_date)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {report.citizen_feedback_status === 'sesuai' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
              <ThumbsUp className="h-3 w-3" />
              Dikonfirmasi Pelapor: Sesuai
            </span>
          )}
          <span className={`rounded-full border px-2.5 py-0.5 font-bold ${meta.badge}`}>
            {meta.label}
          </span>
        </div>
      </div>

      <p className="mt-2 whitespace-pre-line rounded-xl bg-white p-3 text-sm text-slate-700 ring-1 ring-slate-100">
        {report.details}
      </p>

      {/* Notifikasi Bila Pelapor Meminta Tindak Lanjut Lagi */}
      {report.citizen_feedback_status === 'perlu_tindak_lanjut' && (
        <div className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <p className="font-extrabold text-amber-900">
            Pelapor Meminta Tindak Lanjut Tambahan:
          </p>
          <p className="mt-0.5">{report.citizen_feedback_note || '-'}</p>
        </div>
      )}

      {/* Lampiran Dokumen / Foto Bukti Laporan (Privat & Sesuai RLS Jabatan) */}
      {Array.isArray(report.attachments) && report.attachments.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-sky-100 bg-sky-50/50 px-3 py-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-900">
            <Paperclip className="h-3.5 w-3.5 text-sky-700" />
            Lampiran Pelapor:
          </span>
          {report.attachments.map((att, idx) => (
            <button
              key={att.path || idx}
              type="button"
              onClick={async () => {
                try {
                  await openReportAttachment(att.path);
                } catch (err) {
                  onNotify?.(err.message || 'Gagal membuka lampiran laporan.', 'error');
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-800 shadow-2xs hover:bg-sky-50"
            >
              <Paperclip className="h-3 w-3 text-sky-600" />
              <span className="max-w-[180px] truncate">
                {att.label || `Lampiran ${idx + 1}`}
              </span>
              {att.size ? (
                <span className="text-[10px] font-normal text-slate-400">
                  ({Math.max(1, Math.round(att.size / 1024))} KB)
                </span>
              ) : null}
              <ExternalLink className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}

      {/* Jejak Terakhir Pengurus yang Menanggapi */}
      {report.responded_at && (
        <p className="mt-2 text-[11px] text-slate-500">
          Terakhir ditanggapi oleh{' '}
          <strong className="text-slate-700">
            {report.responded_by_role || 'Pengurus RT'}
            {report.responded_by_name ? ` (${report.responded_by_name})` : ''}
          </strong>{' '}
          • {formatDateTime(report.responded_at)}
        </p>
      )}

      {/* Tombol Balasan Cepat Resmi (1-Klik) */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-xl bg-white/90 px-3 py-2 ring-1 ring-slate-200/80">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
          <Zap className="h-3 w-3 text-emerald-600" />
          Balasan Cepat Resmi:
        </span>
        {quickReplyPresets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setStatus(preset.nextStatus);
              setResponse(preset.text);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Form Status, Tanggapan, WA 1-Klik & Simpan */}
      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold"
        >
          <option value="baru">1. Baru Masuk</option>
          <option value="ditinjau">2. Dibaca &amp; Ditinjau</option>
          <option value="selesai">3. Selesai Ditindaklanjuti</option>
        </select>
        <input
          type="text"
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          placeholder="Tanggapan resmi pengurus untuk pelapor..."
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2"
        />
        <div className="flex flex-wrap gap-1.5">
          {waCitizenUrl && (
            <a
              href={waCitizenUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-bold text-emerald-800 hover:bg-emerald-100"
              title="Kirim balasan & tanda terima laporan ke WhatsApp pelapor"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WA Warga
            </a>
          )}
          <button
            type="button"
            onClick={() => onUpdate(report.id, status, response)}
            className="rounded-xl bg-teal-700 px-4 py-2 font-bold text-white hover:bg-teal-800"
          >
            Simpan Tanggapan
          </button>
        </div>
      </div>
    </div>
  );
}
