import { supabase } from '../lib/supabase';
import { OCCUPANCY_LABELS, formatDate, formatPeriodMonth, getTodayDateWib } from './format';

export const RELIGIONS = [
  'Islam',
  'Kristen Protestan',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
  'Kepercayaan',
];

export const EDUCATIONS = [
  'Tidak/Belum Sekolah',
  'Belum Tamat SD/Sederajat',
  'Tamat SD/Sederajat',
  'SLTP/Sederajat',
  'SLTA/Sederajat',
  'Diploma I/II',
  'Akademi/Diploma III/Sarjana Muda',
  'Diploma IV/Strata I',
  'Strata II',
  'Strata III',
];

export const MARITAL_STATUSES = [
  'Belum Kawin',
  'Kawin',
  'Cerai Hidup',
  'Cerai Mati',
];

export const FAMILY_RELATIONS = [
  'Kepala Keluarga',
  'Suami',
  'Istri',
  'Anak',
  'Menantu',
  'Cucu',
  'Orang Tua',
  'Mertua',
  'Famili Lain',
  'Pembantu',
  'Lainnya',
];

export const BLOOD_TYPES = ['Tidak Tahu', 'A', 'B', 'AB', 'O'];

export const CITIZENSHIPS = ['WNI', 'WNA'];

export const IPL_PAYER_LABELS = {
  penghuni: 'Penghuni / Pengontrak',
  pemilik: 'Pemilik Rumah',
};

export const MUTATION_TYPES = {
  lahir: { label: 'Lahir', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  datang: { label: 'Datang / Warga Baru', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  pindah: { label: 'Pindah Keluar', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  mati: { label: 'Meninggal Dunia', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
};

export function maskNik(nik) {
  if (!nik) return '-';
  const clean = String(nik).replace(/\D/g, '');
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 6)}••••••${clean.slice(-4)}`;
}

export function calculateMemberAge(birthDate, birthYear = null) {
  if (birthDate) {
    const dob = new Date(`${birthDate}T00:00:00Z`);
    if (!Number.isNaN(dob.getTime())) {
      const now = new Date();
      let age = now.getUTCFullYear() - dob.getUTCFullYear();
      const m = now.getUTCMonth() - dob.getUTCMonth();
      if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
      return age;
    }
  }
  if (birthYear) {
    return new Date().getFullYear() - Number(birthYear);
  }
  return null;
}

export const DEMOGRAPHIC_FILTERS = [
  { id: 'all', label: 'Semua Aktif' },
  { id: 'ktp_rt003', label: 'KTP RT 003 (Tetap)' },
  { id: 'ktp_luar', label: 'KTP Luar / Kontrak' },
  { id: 'dpt', label: 'DPT Pemilihan RT (ART Psl 12)' },
  { id: 'lansia', label: 'Lansia (≥60 th)' },
  { id: 'anak', label: 'Anak & Balita (≤12 th)' },
];

export function matchesDemographicFilter(member, filterId) {
  if (!member || member.status !== 'aktif') return false;
  if (!filterId || filterId === 'all') return true;
  const age = calculateMemberAge(member.birth_date, member.birth_year);
  const married =
    member.marital_status &&
    member.marital_status.toLowerCase() !== 'belum kawin';

  switch (filterId) {
    case 'ktp_rt003':
      return member.is_resident_ktp === true;
    case 'ktp_luar':
      return member.is_resident_ktp === false;
    case 'dpt':
      // ART Pasal 12: Warga Tetap (KTP/KK setempat), usia >= 17 atau sudah menikah
      return member.is_resident_ktp === true && ((age !== null && age >= 17) || Boolean(married));
    case 'lansia':
      return age !== null && age >= 60;
    case 'anak':
      return age !== null && age <= 12;
    default:
      return true;
  }
}

export async function uploadKkDocument(file, householdId) {
  if (!file || !householdId) return null;
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file scan/foto KK maksimal 5 MB.');
  }
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(file.type)) {
    throw new Error('Format file KK harus JPG, PNG, WEBP, atau PDF.');
  }
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${householdId}/kk-${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from('kk-documents').upload(path, file, {
    cacheControl: '3600',
    upsert: true,
    contentType: file.type,
  });
  if (error) throw error;
  return path;
}

export async function openKkDocument(path) {
  if (!path) return;
  const { data, error } = await supabase.storage
    .from('kk-documents')
    .createSignedUrl(path, 300);
  if (error) throw error;
  if (data?.signedUrl) {
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }
}

/**
 * Compress & optimize formal portrait photo (max 720x900 px, ~50-95 KB WebP/JPEG)
 * so Beranda loads fast on mobile while preserving crisp facial & batik/suit collar details.
 */
async function compressOfficialPortrait(file) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Format foto pengurus harus JPG, PNG, atau WebP.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Ukuran file foto mentah maksimal 8 MB.');
  }

  return new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const maxW = 720;
      const maxH = 900;
      let { width, height } = img;
      const ratio = Math.min(maxW / width, maxH / height, 1);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      const preferMime = 'image/webp';
      canvas.toBlob(
        (blob) => {
          if (blob && blob.type === 'image/webp') {
            resolve(new File([blob], 'portrait.webp', { type: 'image/webp' }));
            return;
          }
          canvas.toBlob(
            (jpgBlob) => {
              if (!jpgBlob) {
                resolve(file);
                return;
              }
              resolve(new File([jpgBlob], 'portrait.jpg', { type: 'image/jpeg' }));
            },
            'image/jpeg',
            0.88
          );
        },
        preferMime,
        0.88
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Gagal memproses gambar foto pengurus.'));
    };
    img.src = objUrl;
  });
}

export async function uploadOfficialPhoto(file, officialId = 'pengurus') {
  if (!file) throw new Error('Pilih file foto pengurus terlebih dahulu.');
  const optimized = await compressOfficialPortrait(file);
  if (optimized.size > 3 * 1024 * 1024) {
    throw new Error('Ukuran foto setelah kompresi melebihi batas 3 MB.');
  }
  const ext =
    optimized.type === 'image/webp'
      ? 'webp'
      : optimized.type === 'image/png'
      ? 'png'
      : 'jpg';
  const safeId = String(officialId || 'pengurus').replace(/[^a-zA-Z0-9_-]/g, '');
  const storagePath = `portraits/${safeId}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('official-photos')
    .upload(storagePath, optimized, {
      cacheControl: '86400',
      upsert: true,
      contentType: optimized.type,
    });
  if (error) throw error;

  const { data } = supabase.storage.from('official-photos').getPublicUrl(storagePath);
  if (!data?.publicUrl) {
    throw new Error('Gagal mendapatkan tautan publik foto pengurus.');
  }
  return {
    photoPath: storagePath,
    photoUrl: data.publicUrl,
  };
}

export async function removeOfficialPhoto(photoPath) {
  if (!photoPath) return;
  await supabase.storage.from('official-photos').remove([photoPath]);
}

export function exportBukuIndukCsv(households, members, filterLabel = 'Semua') {
  const houseMap = new Map((households || []).map((h) => [h.id, h]));
  const header = [
    'Unit Rumah',
    'No. KK',
    'Status Hunian',
    'Pemilik Rumah',
    'Penanggung IPL',
    'No. HP Penghuni',
    'Nama Lengkap',
    'NIK',
    'L/P',
    'Tempat Lahir',
    'Tanggal Lahir',
    'Usia (Th)',
    'Agama',
    'Pendidikan',
    'Pekerjaan',
    'Gol. Darah',
    'Status Perkawinan',
    'Hubungan KK',
    'Kewarganegaraan',
    'KTP RT 003',
    'Status Domisili',
  ];

  const rows = (members || []).map((m) => {
    const h = houseMap.get(m.household_id);
    const age = calculateMemberAge(m.birth_date, m.birth_year);
    return [
      h?.house_code || '-',
      h?.kk_number || '-',
      OCCUPANCY_LABELS[h?.occupancy_status] || h?.occupancy_status || '-',
      h?.owner_name || h?.head_of_family || '-',
      IPL_PAYER_LABELS[h?.ipl_payer] || 'Penghuni',
      h?.phone || '-',
      m.full_name,
      m.nik || '-',
      m.gender,
      m.birth_place || '-',
      m.birth_date || m.birth_year || '-',
      age ?? '-',
      m.religion || '-',
      m.education || '-',
      m.occupation || '-',
      m.blood_type || '-',
      m.marital_status || '-',
      m.relation || '-',
      m.citizenship || 'WNI',
      m.is_resident_ktp ? 'YA' : 'TIDAK',
      m.status || 'aktif',
    ];
  });

  const csv = [header, ...rows]
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\r\n');
  const slug = filterLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Buku-Induk-RT003-${slug}-${getTodayDateWib()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function isEligibleForActivation(member) {
  if (!member || member.status !== 'aktif') return false;
  const cleanNik = String(member.nik || '').replace(/\D/g, '');
  if (cleanNik.length !== 16 || !member.birth_date) return false;
  const dob = new Date(`${member.birth_date}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  const married =
    member.marital_status &&
    member.marital_status.toLowerCase() !== 'belum kawin';
  return age >= 17 || Boolean(married);
}

export function formatLoginEmailFromIdentifier(identifier) {
  const trimmed = String(identifier || '').trim();
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (/^\d{16}$/.test(digitsOnly) && !trimmed.includes('@')) {
    return `${digitsOnly}@warga.rt003.id`;
  }
  return trimmed;
}

export async function invokeResidentAuth(payload, accessToken = null) {
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/resident-auth`;
  const headers = {
    'Content-Type': 'application/json',
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (HTTP ${res.status}).`);
  }
  return data;
}

// =====================================================================
// CSV TEMPLATE & IMPORTER FOR KARTU KELUARGA (KK) DATA
// =====================================================================

const KK_CSV_HEADERS = [
  'jalan',
  'blok_no',
  'no_kk',
  'status_hunian',
  'nama_pemilik',
  'hp_pemilik',
  'penanggung_ipl',
  'hp_penghuni',
  'nama_lengkap',
  'nik',
  'jenis_kelamin',
  'tempat_lahir',
  'tanggal_lahir',
  'agama',
  'pendidikan',
  'pekerjaan',
  'gol_darah',
  'status_perkawinan',
  'hubungan_kk',
  'kewarganegaraan',
  'ktp_rt003',
];

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadKkImportTemplate() {
  const sampleRows = [
    [
      'Jl. Gitar',
      'Blok E/11',
      '3671050101200001',
      'tetap',
      'Danial Rizqy Fadilah',
      '0812-8853-0574',
      'penghuni',
      '0812-8853-0574',
      'Danial Rizqy Fadilah',
      '3671050101900001',
      'L',
      'Tangerang',
      '1990-01-01',
      'Islam',
      'Diploma IV/Strata I',
      'Karyawan Swasta',
      'O',
      'Kawin',
      'Kepala Keluarga',
      'WNI',
      'YA',
    ],
    [
      'Jl. Gitar',
      'Blok E/11',
      '3671050101200001',
      'tetap',
      'Danial Rizqy Fadilah',
      '0812-8853-0574',
      'penghuni',
      '0812-8853-0574',
      'Ayu Handayani',
      '3671054505920002',
      'P',
      'Jakarta',
      '1992-05-05',
      'Islam',
      'Diploma IV/Strata I',
      'Mengurus Rumah Tangga',
      'A',
      'Kawin',
      'Istri',
      'WNI',
      'YA',
    ],
    [
      'Jl. Jazz',
      'Blok F/05',
      '3173011204190009',
      'tidak_tetap',
      'Bpk. Pemilik (Warga RT 003)',
      '0812-0000-1111',
      'penghuni',
      '0813-2222-3333',
      'Contoh Pengontrak',
      '3173011508950003',
      'L',
      'Bandung',
      '1995-08-15',
      'Islam',
      'SLTA/Sederajat',
      'Karyawan Swasta',
      'B',
      'Kawin',
      'Kepala Keluarga',
      'WNI',
      'TIDAK',
    ],
  ];

  const csv = [KK_CSV_HEADERS, ...sampleRows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Template-Impor-KK-RT003.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function splitCsvLine(line, delimiter) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeDateInput(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // Support DD/MM/YYYY or DD-MM-YYYY from Indonesian Excel
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    const [, dd, mm, yyyy] = m;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  return null;
}

export function parseKkCsvText(text) {
  const cleaned = String(text || '').replace(/^\uFEFF/, '');
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('File CSV kosong atau tidak memiliki baris data.');
  }

  // Detect delimiter (',' vs ';' for Indonesian Excel)
  const firstLine = lines[0];
  const delimiter =
    (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';

  const headers = splitCsvLine(firstLine, delimiter).map((h) => h.toLowerCase());
  const idx = (name) => headers.indexOf(name);

  if (idx('jalan') === -1 || idx('blok_no') === -1 || idx('nama_lengkap') === -1) {
    throw new Error(
      'Header CSV tidak sesuai template. Pastikan kolom wajib "jalan", "blok_no", dan "nama_lengkap" tersedia.'
    );
  }

  const validStatuses = new Set(['tetap', 'tidak_tetap', 'kosong', 'dua_rumah', 'usaha']);
  const householdsMap = new Map();
  const members = [];
  const warnings = [];

  for (let r = 1; r < lines.length; r += 1) {
    const cols = splitCsvLine(lines[r], delimiter);
    const get = (name) => {
      const i = idx(name);
      return i >= 0 ? (cols[i] || '').trim() : '';
    };

    const street = get('jalan');
    const block = get('blok_no');
    const fullName = get('nama_lengkap');
    if (!street || !block || !fullName) {
      warnings.push(`Baris ${r + 1} dilewati: jalan, blok_no, atau nama_lengkap kosong.`);
      continue;
    }

    const houseCode = `${street} ${block}`.trim();
    const rawStatus = get('status_hunian').toLowerCase();
    const occupancyStatus = validStatuses.has(rawStatus) ? rawStatus : 'tetap';
    const rawPayer = get('penanggung_ipl').toLowerCase();
    const iplPayer = rawPayer === 'pemilik' ? 'pemilik' : 'penghuni';
    const relation = get('hubungan_kk') || 'Kepala Keluarga';
    const kkNumber = get('no_kk').replace(/\D/g, '') || null;

    if (!householdsMap.has(houseCode)) {
      householdsMap.set(houseCode, {
        house_code: houseCode,
        street_name: street,
        block_number: block,
        kk_number: kkNumber,
        head_of_family: fullName,
        occupancy_status: occupancyStatus,
        owner_name: get('nama_pemilik') || fullName,
        owner_phone: get('hp_pemilik') || get('hp_penghuni') || null,
        ipl_payer: iplPayer,
        phone: get('hp_penghuni') || null,
      });
    } else if (relation.toLowerCase().includes('kepala')) {
      householdsMap.get(houseCode).head_of_family = fullName;
    }

    const rawNik = get('nik').replace(/\D/g, '');
    if (rawNik && rawNik.length !== 16) {
      warnings.push(
        `Baris ${r + 1} (${fullName}): NIK "${rawNik}" tidak 16 digit (akan tetap disimpan, tetapi belum bisa aktivasi login).`
      );
    }

    const rawGender = get('jenis_kelamin').toUpperCase();
    const gender = rawGender.startsWith('P') || rawGender === 'W' ? 'P' : 'L';
    const birthDate = normalizeDateInput(get('tanggal_lahir'));
    const ktpRaw = get('ktp_rt003').toUpperCase();
    const isResidentKtp = ktpRaw ? !['TIDAK', 'NO', 'FALSE', '0'].includes(ktpRaw) : occupancyStatus === 'tetap';

    members.push({
      house_code: houseCode,
      full_name: fullName,
      nik: rawNik || null,
      gender,
      birth_place: get('tempat_lahir') || null,
      birth_date: birthDate,
      religion: get('agama') || 'Islam',
      education: get('pendidikan') || null,
      occupation: get('pekerjaan') || null,
      blood_type: get('gol_darah') || 'Tidak Tahu',
      marital_status: get('status_perkawinan') || 'Belum Kawin',
      relation,
      citizenship: get('kewarganegaraan').toUpperCase() === 'WNA' ? 'WNA' : 'WNI',
      is_resident_ktp: isResidentKtp,
      status: 'aktif',
    });
  }

  return {
    households: Array.from(householdsMap.values()),
    members,
    warnings,
  };
}

// =====================================================================
// KELURAHAN POPULATION RECAP REPORT (CSV & PRINT PDF)
// =====================================================================

export function computeMonthlyMutationSummary(mutations, currentMale, currentFemale, currentKk) {
  const counts = {
    lahirL: 0,
    lahirP: 0,
    matiL: 0,
    matiP: 0,
    pindahL: 0,
    pindahP: 0,
    datangL: 0,
    datangP: 0,
  };

  for (const m of mutations || []) {
    const isL = m.gender === 'L';
    if (m.mutation_type === 'lahir') isL ? (counts.lahirL += 1) : (counts.lahirP += 1);
    if (m.mutation_type === 'mati') isL ? (counts.matiL += 1) : (counts.matiP += 1);
    if (m.mutation_type === 'pindah') isL ? (counts.pindahL += 1) : (counts.pindahP += 1);
    if (m.mutation_type === 'datang') isL ? (counts.datangL += 1) : (counts.datangP += 1);
  }

  const prevMale = Math.max(
    0,
    currentMale - counts.lahirL - counts.datangL + counts.matiL + counts.pindahL
  );
  const prevFemale = Math.max(
    0,
    currentFemale - counts.lahirP - counts.datangP + counts.matiP + counts.pindahP
  );

  return {
    ...counts,
    prevMale,
    prevFemale,
    prevTotal: prevMale + prevFemale,
    lahirTotal: counts.lahirL + counts.lahirP,
    matiTotal: counts.matiL + counts.matiP,
    pindahTotal: counts.pindahL + counts.pindahP,
    datangTotal: counts.datangL + counts.datangP,
    currentMale,
    currentFemale,
    currentTotal: currentMale + currentFemale,
    currentKk,
  };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportPopulationRecapCsv(summary, periodMonth) {
  const header = [
    'RT',
    'RW',
    'Periode',
    'Bulan Lalu (L)',
    'Bulan Lalu (P)',
    'Bulan Lalu (JML)',
    'Lahir (L)',
    'Lahir (P)',
    'Lahir (JML)',
    'Mati (L)',
    'Mati (P)',
    'Mati (JML)',
    'Pindah (L)',
    'Pindah (P)',
    'Pindah (JML)',
    'Datang (L)',
    'Datang (P)',
    'Datang (JML)',
    'Bulan Ini (L)',
    'Bulan Ini (P)',
    'Bulan Ini (JML)',
    'Jumlah KK',
  ];

  const row = [
    '003',
    '06',
    formatPeriodMonth(periodMonth),
    summary.prevMale,
    summary.prevFemale,
    summary.prevTotal,
    summary.lahirL,
    summary.lahirP,
    summary.lahirTotal,
    summary.matiL,
    summary.matiP,
    summary.matiTotal,
    summary.pindahL,
    summary.pindahP,
    summary.pindahTotal,
    summary.datangL,
    summary.datangP,
    summary.datangTotal,
    summary.currentMale,
    summary.currentFemale,
    summary.currentTotal,
    summary.currentKk,
  ];

  const csv = [header, row].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Rekap-Penduduk-RT003-${periodMonth}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printPopulationRecapKelurahan({
  summary,
  mutations,
  periodMonth,
  rtProfile,
  officials,
}) {
  const win = window.open('', '_blank', 'width=1100,height=720');
  if (!win) {
    throw new Error('Pop-up cetak diblokir browser. Izinkan pop-up lalu coba lagi.');
  }

  const ketua =
    officials?.find((o) => o.position.toLowerCase().includes('ketua'))?.full_name ||
    'Danial Rizqy Fadilah';
  const periodLabel = formatPeriodMonth(periodMonth).toUpperCase();
  const today = formatDate(new Date().toISOString());

  const detailHtml =
    mutations.length === 0
      ? '<tr><td colspan="6" style="text-align:center;color:#64748b;">Nihil (tidak ada mutasi penduduk pada bulan ini).</td></tr>'
      : mutations
          .map(
            (m, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td>${escapeHtml(formatDate(m.mutation_date))}</td>
            <td>${escapeHtml(MUTATION_TYPES[m.mutation_type]?.label || m.mutation_type)}</td>
            <td>${escapeHtml(m.full_name)}</td>
            <td style="text-align:center;">${escapeHtml(m.gender)}</td>
            <td>${escapeHtml(m.house_code || '-')} ${m.notes ? `— ${escapeHtml(m.notes)}` : ''}</td>
          </tr>`
          )
          .join('');

  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Rekap Laporan Jumlah Penduduk RT 003/06 — ${escapeHtml(periodLabel)}</title>
  <style>
    @page { size: landscape; margin: 14mm; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #0f172a; margin: 20px; }
    .head { text-align: center; margin-bottom: 16px; }
    .head h1 { margin: 0; font-size: 14px; }
    .head p { margin: 2px 0; font-size: 12px; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th, td { border: 1px solid #334155; padding: 5px 6px; text-align: center; }
    th { background: #ecfdf5; font-size: 10px; }
    .left { text-align: left; }
    .sign { display: flex; justify-content: flex-end; margin-top: 24px; }
    .sign-box { text-align: center; width: 240px; }
    .sign-name { margin-top: 56px; font-weight: bold; text-decoration: underline; }
    @media print { .noprint { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="noprint" style="text-align:right;margin-bottom:10px;">
    <button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:8px 16px;border-radius:6px;font-weight:bold;cursor:pointer;">Cetak / Simpan PDF</button>
  </div>
  <div class="head">
    <h1>REKAP LAPORAN JUMLAH PENDUDUK RT ${escapeHtml(rtProfile?.rt_number || '003')}/${escapeHtml(rtProfile?.rw_number || '06')}</h1>
    <p>KELURAHAN ${escapeHtml((rtProfile?.kelurahan || 'CIPONDOH').toUpperCase())} KECAMATAN ${escapeHtml((rtProfile?.kecamatan || 'CIPONDOH').toUpperCase())} ${escapeHtml((rtProfile?.kota || 'KOTA TANGERANG').toUpperCase())}</p>
    <p>BULAN ${escapeHtml(periodLabel)}</p>
  </div>

  <table>
    <thead>
      <tr>
        <th rowspan="2">NO</th>
        <th rowspan="2">RT</th>
        <th rowspan="2">RW</th>
        <th colspan="3">PENDUDUK BULAN LALU</th>
        <th colspan="3">LAHIR</th>
        <th colspan="3">MATI</th>
        <th colspan="3">PINDAH</th>
        <th colspan="3">DATANG</th>
        <th colspan="3">PENDUDUK BULAN INI</th>
        <th rowspan="2">JML KK</th>
      </tr>
      <tr>
        <th>L</th><th>P</th><th>JML</th>
        <th>L</th><th>P</th><th>JML</th>
        <th>L</th><th>P</th><th>JML</th>
        <th>L</th><th>P</th><th>JML</th>
        <th>L</th><th>P</th><th>JML</th>
        <th>L</th><th>P</th><th>JML</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>1</td>
        <td>003</td>
        <td>06</td>
        <td>${summary.prevMale}</td><td>${summary.prevFemale}</td><td><strong>${summary.prevTotal}</strong></td>
        <td>${summary.lahirL || '-'}</td><td>${summary.lahirP || '-'}</td><td>${summary.lahirTotal || '-'}</td>
        <td>${summary.matiL || '-'}</td><td>${summary.matiP || '-'}</td><td>${summary.matiTotal || '-'}</td>
        <td>${summary.pindahL || '-'}</td><td>${summary.pindahP || '-'}</td><td>${summary.pindahTotal || '-'}</td>
        <td>${summary.datangL || '-'}</td><td>${summary.datangP || '-'}</td><td>${summary.datangTotal || '-'}</td>
        <td>${summary.currentMale}</td><td>${summary.currentFemale}</td><td><strong>${summary.currentTotal}</strong></td>
        <td><strong>${summary.currentKk}</strong></td>
      </tr>
    </tbody>
  </table>

  <h3 style="font-size:11px;margin:0 0 6px;">RINCIAN MUTASI PENDUDUK BULAN ${escapeHtml(periodLabel)}</h3>
  <table>
    <thead>
      <tr>
        <th>No</th><th>Tanggal</th><th>Jenis Mutasi</th><th class="left">Nama</th><th>L/P</th><th class="left">Alamat / Keterangan</th>
      </tr>
    </thead>
    <tbody>${detailHtml}</tbody>
  </table>

  <div class="sign">
    <div class="sign-box">
      <p>Tangerang, ${escapeHtml(today)}<br/><strong>KETUA RT. ${escapeHtml(rtProfile?.rt_number || '003')}/${escapeHtml(rtProfile?.rw_number || '06')}</strong></p>
      <div class="sign-name">${escapeHtml(ketua)}</div>
    </div>
  </div>
</body>
</html>`);
  win.document.close();
}
