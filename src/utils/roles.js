export const PENGURUS_ROLES = [
  'super_admin',
  'ketua_rt',
  'sekretaris',
  'bendahara',
  'seksi_kegiatan',
];

export const ROLE_META = {
  warga: {
    label: 'Warga RT 003',
    shortLabel: 'Warga',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    scope: 'Akses informasi publik, Kas RT (jika terverifikasi), dan Portal Warga pribadi.',
  },
  super_admin: {
    label: 'Administrator Sistem',
    shortLabel: 'Admin Sistem',
    badge: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    scope:
      'Akses penuh pengembang & pemeliharaan sistem: seluruh modul publik, administrasi, keuangan/IPL, verifikasi warga, serta penetapan seluruh jabatan pengurus.',
  },
  ketua_rt: {
    label: 'Ketua RT',
    shortLabel: 'Ketua RT',
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    scope:
      'Kewenangan penuh: pengawasan seluruh modul, profil RT, administrasi surat, data warga, penetapan pengurus, serta keuangan/IPL (AD Pasal 11 ayat 1).',
  },
  sekretaris: {
    label: 'Sekretaris RT',
    shortLabel: 'Sekretaris',
    badge: 'bg-teal-100 text-teal-900 border-teal-300',
    scope:
      'Pelayanan administrasi surat, data rumah/KK, verifikasi akun warga, profil/statistik RT, pengumuman & laporan warga. Pembukuan kas/IPL bersifat pantau saja (AD Pasal 11 ayat 2).',
  },
  bendahara: {
    label: 'Bendahara RT',
    shortLabel: 'Bendahara',
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
    scope:
      'Penatausahaan Buku Kas RT, penerbitan & verifikasi tagihan IPL, pembaruan tarif IPL unit rumah, serta informasi rekening/QRIS RT (AD Pasal 11 ayat 3).',
  },
  seksi_kegiatan: {
    label: 'Bidang / Seksi Kegiatan',
    shortLabel: 'Seksi Kegiatan',
    badge: 'bg-sky-100 text-sky-900 border-sky-300',
    scope:
      'Publikasi pengumuman, berita, agenda kegiatan warga serta tindak lanjut aspirasi & pengaduan kegiatan lingkungan (KEP-01 Diktum KETIGA & AD Pasal 11 ayat 4).',
  },
};

export function isPengurusRole(role) {
  return PENGURUS_ROLES.includes(role);
}

export function getRoleMeta(role) {
  return ROLE_META[role] || ROLE_META.warga;
}

export function getPermissions(role) {
  const isSuperAdmin = role === 'super_admin';
  const isKetua = role === 'ketua_rt';
  const isSekretaris = role === 'sekretaris';
  const isBendahara = role === 'bendahara';
  const isSeksi = role === 'seksi_kegiatan';
  const isPengurus = isSuperAdmin || isKetua || isSekretaris || isBendahara || isSeksi;

  return {
    role: role || 'warga',
    isSuperAdmin,
    isPengurus,
    isKetua,
    isSekretaris,
    isBendahara,
    isSeksi,

    // Profil RT & Statistik
    canEditRtProfile: isSuperAdmin || isKetua || isSekretaris,
    canEditBankInfo: isSuperAdmin || isKetua || isSekretaris || isBendahara,

    // Pengumuman & Agenda
    canManageAnnouncements: isSuperAdmin || isKetua || isSekretaris || isSeksi,

    // Buku Kas RT
    canViewCashLedger: isPengurus,
    canManageCashLedger: isSuperAdmin || isKetua || isBendahara,

    // Data Rumah / KK & Akun Warga
    canViewHouseholds: isSuperAdmin || isKetua || isSekretaris || isBendahara,
    canManageHouseholds: isSuperAdmin || isKetua || isSekretaris,
    canManageAccounts: isSuperAdmin || isKetua || isSekretaris,
    canAssignSuperAdmin: isSuperAdmin,

    // Tagihan & Verifikasi IPL
    canViewIplBills: isSuperAdmin || isKetua || isBendahara || isSekretaris,
    canManageIplBills: isSuperAdmin || isKetua || isBendahara,

    // Surat & Laporan Warga
    canManageLetters: isSuperAdmin || isKetua || isSekretaris,
    canManageAllReports: isSuperAdmin || isKetua || isSekretaris,
    canManageActivityReports: isSuperAdmin || isKetua || isSekretaris || isSeksi,
  };
}

export const PERMISSION_MATRIX_ROWS = [
  {
    module: 'Profil RT & Statistik Penduduk',
    ketua_rt: 'Kelola Penuh',
    sekretaris: 'Kelola Penuh',
    bendahara: 'Edit Rekening/QRIS',
    seksi_kegiatan: 'Lihat Saja',
  },
  {
    module: 'Pengumuman, Surat Edaran & Agenda',
    ketua_rt: 'Kelola Penuh',
    sekretaris: 'Kelola Penuh',
    bendahara: 'Lihat Saja',
    seksi_kegiatan: 'Kelola Penuh',
  },
  {
    module: 'Buku Kas RT (Pemasukan/Pengeluaran)',
    ketua_rt: 'Kelola Penuh',
    sekretaris: 'Pantau Saja',
    bendahara: 'Kelola Penuh',
    seksi_kegiatan: 'Pantau Saja',
  },
  {
    module: 'Tagihan & Verifikasi Lunas IPL',
    ketua_rt: 'Kelola Penuh',
    sekretaris: 'Pantau Saja',
    bendahara: 'Kelola Penuh',
    seksi_kegiatan: 'Tidak Ada Akses',
  },
  {
    module: 'Data Rumah/KK & Verifikasi Akun',
    ketua_rt: 'Kelola Penuh',
    sekretaris: 'Kelola Penuh',
    bendahara: 'Lihat Daftar Rumah',
    seksi_kegiatan: 'Tidak Ada Akses',
  },
  {
    module: 'Permohonan Surat Pengantar',
    ketua_rt: 'Kelola Penuh',
    sekretaris: 'Kelola Penuh',
    bendahara: 'Tidak Ada Akses',
    seksi_kegiatan: 'Tidak Ada Akses',
  },
  {
    module: 'Lapor Tamu / Warga Baru / Aspirasi',
    ketua_rt: 'Kelola Penuh',
    sekretaris: 'Kelola Penuh',
    bendahara: 'Tidak Ada Akses',
    seksi_kegiatan: 'Aspirasi & Pengaduan',
  },
];
