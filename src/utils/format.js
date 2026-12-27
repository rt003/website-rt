export function formatRupiah(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Returns YYYY-MM-DD strictly in Asia/Jakarta (WIB, UTC+7),
 * avoiding 00:00–06:59 WIB rolling back to yesterday's UTC date.
 */
export function getTodayDateWib() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback below
  }
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

export function getCurrentPeriodWib() {
  return getTodayDateWib().slice(0, 7);
}

export function formatDate(dateString) {
  if (!dateString) return '-';
  const raw = String(dateString).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, day] = raw.split('-').map(Number);
    const localDate = new Date(y, m - 1, day);
    if (!Number.isNaN(localDate.getTime())) {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(localDate);
    }
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return dateString;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(dateString) {
  if (!dateString) return '-';
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return dateString;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatPeriodMonth(periodMonth) {
  if (!periodMonth || !periodMonth.includes('-')) return periodMonth || '-';
  const [year, month] = periodMonth.split('-');
  const d = new Date(Number(year), Number(month) - 1, 1);
  if (Number.isNaN(d.getTime())) return periodMonth;
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export const IPL_TARIFFS = [
  {
    key: 'kosong',
    label: 'Rumah Kosong / Tidak Dihuni',
    amount: 50000,
    desc: 'Per bulan per 1 unit rumah kosong tidak berpenghuni (ART Pasal 4 ayat 1a).',
  },
  {
    key: 'tetap',
    label: '1 Rumah Dihuni (Warga Tetap / Kontrak)',
    amount: 100000,
    desc: 'Per bulan per 1 unit rumah tempat tinggal (ART Pasal 4 ayat 1b).',
  },
  {
    key: 'dua_rumah',
    label: '2 Rumah Dijadikan Satu',
    amount: 130000,
    desc: 'Per bulan untuk 2 unit rumah yang digabung menjadi satu hunian (ART Pasal 4 ayat 1c).',
  },
  {
    key: 'usaha',
    label: 'Rumah untuk Tujuan Usaha',
    amount: 500000,
    desc: 'Per bulan untuk rumah yang digunakan aktivitas usaha komersial (ART Pasal 4 ayat 1d).',
  },
];

export const OCCUPANCY_LABELS = {
  tetap: 'Warga Tetap (1 Rumah)',
  tidak_tetap: 'Warga Tidak Tetap / Kontrak',
  kosong: 'Rumah Kosong',
  dua_rumah: '2 Rumah Dijadikan Satu',
  usaha: 'Rumah untuk Usaha',
};

export function defaultTariffForOccupancy(status) {
  switch (status) {
    case 'kosong':
      return 50000;
    case 'dua_rumah':
      return 130000;
    case 'usaha':
      return 500000;
    default:
      return 100000;
  }
}

export const ANNOUNCEMENT_CATEGORY_META = {
  pengumuman: { label: 'Pengumuman', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  surat_edaran: { label: 'Surat Edaran', badge: 'bg-teal-100 text-teal-800 border-teal-200' },
  berita: { label: 'Berita RT', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  agenda: { label: 'Agenda Kegiatan', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
};

export const IPL_STATUS_META = {
  belum_bayar: { label: 'Belum Bayar', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  menunggu_verifikasi: { label: 'Menunggu Verifikasi', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  lunas: { label: 'Lunas', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  tunggakan: { label: 'Tunggakan', badge: 'bg-rose-100 text-rose-800 border-rose-200' },
};

export const LETTER_STATUS_META = {
  diajukan: {
    label: 'Diajukan Warga',
    shortLabel: 'Diajukan',
    step: 1,
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    citizenHint:
      'Permohonan surat Anda telah diterima sistem dan menunggu pemeriksaan data oleh Sekretaris RT.',
  },
  diproses: {
    label: 'Diproses Sekretaris',
    shortLabel: 'Verifikasi',
    step: 2,
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    citizenHint:
      'Data & kelengkapan Anda sedang diverifikasi dan disiapkan penomorannya oleh Sekretaris RT.',
  },
  menunggu_ttd: {
    label: 'Diparaf Sekretaris — Menunggu TTD Ketua RT',
    shortLabel: 'Menunggu TTD Ketua RT',
    step: 3,
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    citizenHint:
      'Surat Anda telah diverifikasi, dicetak, dan diparaf oleh Sekretaris RT serta siap untuk penandatanganan & stempel Ketua RT. Lihat catatan Sekretaris di bawah untuk teknis pengambilan/penandatanganan.',
  },
  selesai: {
    label: 'Selesai — Sudah Ditandatangani Ketua RT',
    shortLabel: 'Selesai & Siap Diambil',
    step: 4,
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    citizenHint:
      'Surat resmi Anda telah ditandatangani Ketua RT dan selesai diproses. Silakan hubungi Sekretaris RT (Blok F/14) atau Ketua RT (Blok E/11) apabila belum diterima.',
  },
  ditolak: {
    label: 'Ditolak / Perlu Perbaikan',
    shortLabel: 'Perlu Perbaikan',
    step: 0,
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    citizenHint:
      'Permohonan belum dapat diproses. Mohon periksa catatan dari Pengurus RT di bawah ini.',
  },
};

export const REPORT_TYPE_LABELS = {
  tamu_menginap: 'Lapor Tamu Menginap (>1×24 Jam)',
  warga_baru: 'Lapor Warga Baru (2×24 Jam)',
  warga_pindah: 'Lapor Rencana Pindah',
  pekerja_art: 'Lapor ART / Tukang Menginap',
  pengaduan: 'Pengaduan Lingkungan',
  aspirasi: 'Aspirasi / Usulan Warga',
};

export const REPORT_STATUS_META = {
  baru: {
    label: 'Baru Masuk',
    shortLabel: 'Diterima',
    step: 1,
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    citizenHint:
      'Laporan Anda telah masuk dan tercatat di sistem RT 003. Menunggu pembacaan & peninjauan Pengurus RT.',
  },
  ditinjau: {
    label: 'Dibaca & Ditinjau',
    shortLabel: 'Ditinjau Pengurus',
    step: 2,
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    citizenHint:
      'Laporan Anda telah dibaca dan sedang dalam proses tindak lanjut / koordinasi oleh Pengurus RT 003.',
  },
  selesai: {
    label: 'Selesai Ditindaklanjuti',
    shortLabel: 'Selesai',
    step: 3,
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    citizenHint:
      'Laporan Anda telah selesai dicatat dan ditindaklanjuti oleh Pengurus RT 003 / RW 06.',
  },
};

export const LETTER_TYPES = [
  'Surat Pengantar Umum (KTP / KK / Kelurahan)',
  'Surat Keterangan Domisili',
  'Surat Keterangan Kematian',
  'Surat Keterangan Belum Menikah / Janda / Duda',
  'Izin Renovasi / Pembangunan Bangunan',
  'Izin Penggunaan Jalan / Fasos untuk Acara',
  'Surat Pengantar Pindah Keluar Wilayah',
];

export function formatWhatsAppLink(phone, text = '') {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return null;
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  if (text) {
    return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/${normalized}`;
}
