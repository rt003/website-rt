export const QUICK_RULES = [
  {
    id: 'lapor-warga',
    badge: 'AD Psl 6 • ART Psl 1',
    title: 'Lapor Warga Baru 2×24 Jam',
    highlight: 'Maks. 2×24 Jam',
    desc: 'Warga baru wajib lapor Ketua RT dengan fotokopi KTP/KK (dan Surat Nikah/Pindah). Warga pindah lapor maks. H-3 & lunasi kewajiban iuran.',
    tone: 'emerald',
  },
  {
    id: 'tamu',
    badge: 'ART Pasal 2',
    title: 'Tamu & Pekerja Menginap',
    highlight: '> 1×24 Jam Wajib Lapor',
    desc: 'Tamu menginap >1×24 jam serta ART/tukang/sopir menginap wajib dilaporkan identitasnya. Tamu non-mahram dibatasi s.d. pukul 22.00 WIB.',
    tone: 'teal',
  },
  {
    id: 'ipl',
    badge: 'ART Pasal 4 & 5',
    title: 'Iuran IPL & Jatuh Tempo',
    highlight: 'Tgl 25 Setiap Bulan',
    desc: 'Rp50rb kosong • Rp100rb 1 rumah • Rp130rb 2 rumah jadi satu • Rp500rb usaha. Tunggakan 2 bln (SP 1), 3 bln (SP 2 & tunda layanan).',
    tone: 'amber',
  },
  {
    id: 'renovasi',
    badge: 'ART Pasal 6',
    title: 'Jam Kerja Renovasi',
    highlight: '08.00 – 17.00 WIB',
    desc: 'Wajib lapor Ketua RT & izin tetangga sekitar. Material di jalan maks. 1×24 jam (maks. 1/3 jalan + lampu). Alat berat wajib lapor H-3.',
    tone: 'sky',
  },
  {
    id: 'parkir',
    badge: 'ART Pasal 7',
    title: 'Parkir & Lalu Lintas',
    highlight: 'Maks. 20 km/jam',
    desc: 'Dilarang parkir permanen di jalan umum atau Fasos/Fasum. Acara yang menggunakan jalan umum/Fasos wajib lapor maks. H-5.',
    tone: 'emerald',
  },
  {
    id: 'sosial',
    badge: 'ART Pasal 9',
    title: 'Dana Sosial & Kematian',
    highlight: 'Maks. Rp200.000',
    desc: 'Santunan sosial (sakit/lahir/kecelakaan) & santunan duka langsung RT maks. Rp200rb, iuran duka ke RW Rp200rb, fasilitas RT gratis saat duka.',
    tone: 'rose',
  },
];

export const AD_ART_CHAPTERS = [
  // ===================== ANGGARAN DASAR (AD) =====================
  {
    id: 'ad-bab-1',
    docType: 'AD',
    bab: 'BAB I',
    title: 'Nama, Waktu, dan Kedudukan',
    articles: [
      {
        pasal: 'Pasal 1',
        points: [
          'Organisasi ini bernama Rukun Tetangga 003, selanjutnya disingkat RT 003, yang berkedudukan di wilayah Rukun Warga 06 Perumahan Taman Cipondoh Permai, Kelurahan Cipondoh, Kecamatan Cipondoh, Kota Tangerang, Provinsi Banten.',
        ],
      },
      {
        pasal: 'Pasal 2',
        points: [
          'RT 003 didirikan untuk jangka waktu yang tidak terbatas, sepanjang masih diakui keberadaannya oleh Pemerintah Daerah.',
        ],
      },
    ],
  },
  {
    id: 'ad-bab-2',
    docType: 'AD',
    bab: 'BAB II',
    title: 'Asas dan Tujuan',
    articles: [
      {
        pasal: 'Pasal 3',
        points: [
          'RT 003 berasaskan Pancasila dan Undang-Undang Dasar 1945, serta berlandaskan pada asas kekeluargaan, musyawarah mufakat, dan kemandirian.',
        ],
      },
      {
        pasal: 'Pasal 4 — Tujuan Pembentukan RT 003',
        points: [
          '1. Membantu kelancaran pelaksanaan tugas pemerintahan, pembangunan, dan kemasyarakatan.',
          '2. Memelihara keamanan, ketertiban, dan kerukunan hidup antarwarga.',
          '3. Menampung dan menyalurkan aspirasi warga dalam pembangunan wilayah.',
          '4. Mengembangkan potensi swadaya masyarakat dalam segala bidang.',
        ],
      },
    ],
  },
  {
    id: 'ad-bab-3',
    docType: 'AD',
    bab: 'BAB III',
    title: 'Keanggotaan',
    articles: [
      {
        pasal: 'Pasal 5 — Jenis Anggota',
        points: [
          '1. Warga Tetap: Penduduk WNI atau WNA yang secara sah terdaftar dalam Kartu Keluarga (KK) dan/atau memiliki KTP dengan alamat di wilayah RT 003 serta bertempat tinggal secara fisik.',
          '2. Warga Tidak Tetap: Penduduk yang berdomisili secara fisik di wilayah RT 003 (termasuk penyewa, pengontrak, indekos) namun administrasi kependudukannya (KTP/KK) masih tercatat di luar wilayah RT 003.',
        ],
      },
      {
        pasal: 'Pasal 6 — Kewajiban Lapor Kedatangan',
        points: [
          'Setiap warga, baik Tetap maupun Tidak Tetap, wajib melaporkan keberadaannya kepada Pengurus RT selambat-lambatnya 2×24 jam sejak kedatangan, dengan menyerahkan fotokopi identitas diri.',
        ],
      },
    ],
  },
  {
    id: 'ad-bab-4',
    docType: 'AD',
    bab: 'BAB IV',
    title: 'Hak dan Kewajiban Warga',
    articles: [
      {
        pasal: 'Pasal 7 — Hak Warga',
        points: [
          '1. Berhak mendapatkan pelayanan administrasi kependudukan dan surat pengantar yang sama tanpa diskriminasi.',
          '2. Berhak menyampaikan pendapat, usul, dan saran dalam musyawarah warga, baik lisan maupun tulisan.',
          '3. Berhak mengetahui laporan keuangan dan program kerja RT (Hak Informasi dan Transparansi).',
          '4. Khusus Warga Tetap yang telah berusia minimal 17 tahun atau sudah menikah memiliki hak untuk memilih dan dipilih sebagai Pengurus RT.',
        ],
      },
      {
        pasal: 'Pasal 8 — Kewajiban Warga',
        points: [
          '1. Membayar Iuran Pengelolaan Lingkungan (IPL) yang besarnya ditetapkan dalam musyawarah warga.',
          '2. Berpartisipasi aktif dalam kegiatan gotong royong, kerja bakti, dan sistem keamanan lingkungan (Siskamling).',
          '3. Menjaga kebersihan, ketertiban, keamanan, dan norma sosial yang berlaku di lingkungan.',
          '4. Mematuhi seluruh ketentuan dalam AD/ART serta keputusan musyawarah warga.',
        ],
      },
    ],
  },
  {
    id: 'ad-bab-5',
    docType: 'AD',
    bab: 'BAB V',
    title: 'Struktur, Masa Bakti, dan Tugas Pengurus RT',
    articles: [
      {
        pasal: 'Pasal 9 & 10 — Susunan & Masa Bakti',
        points: [
          'Susunan Pengurus RT sekurang-kurangnya terdiri atas: Ketua, Sekretaris, Bendahara, dan Bidang/Seksi sesuai kebutuhan.',
          'Masa bakti Pengurus RT adalah 5 (lima) tahun sejak penetapan SK Lurah. Jika terjadi kekosongan jabatan Ketua RT sebelum masa bakti berakhir, dipilih Pejabat Sementara (Pjs) melalui musyawarah pengurus atau pemilihan antarwaktu.',
        ],
      },
      {
        pasal: 'Pasal 11 — Pembagian Tugas Pengurus',
        points: [
          'Ketua RT: Membantu Lurah dalam pelayanan pemerintahan & data kependudukan, memelihara keamanan & kerukunan, menggerakkan gotong royong, sosialisasi program daerah, mendukung aplikasi administrasi, dan menyampaikan laporan bulanan ke Lurah melalui Ketua RW.',
          'Sekretaris RT: Melaksanakan pelayanan administrasi RT, mengadministrasikan pelaporan kegiatan & data dari bidang/seksi, serta memberi saran/pertimbangan kepada Ketua RT.',
          'Bendahara RT: Menatausahakan pembukuan dan pelaporan keuangan RT, mengadministrasikan hasil kegiatan, serta menyampaikan usul/pendapat kepada Ketua RT.',
          'Bidang/Seksi RT: Melaksanakan, membina, dan mengoordinasikan kegiatan sesuai bidang/seksinya serta mengadministrasikan hasil kegiatan.',
        ],
      },
    ],
  },
  {
    id: 'ad-bab-6',
    docType: 'AD',
    bab: 'BAB VI',
    title: 'Musyawarah dan Rapat',
    articles: [
      {
        pasal: 'Pasal 12 — Forum Musyawarah',
        points: [
          '1. Musyawarah Warga: Forum kekuasaan tertinggi, diadakan sekurang-kurangnya 1 kali setahun untuk LPJ dan perencanaan program.',
          '2. Rapat Pengurus: Diadakan berkala sekurang-kurangnya 3 bulan sekali untuk evaluasi operasional rutin.',
          '3. Rapat Insidental: Diadakan sewaktu-waktu oleh Ketua RT atau atas permintaan sekurang-kurangnya 1/3 jumlah Kepala Keluarga.',
          '4. Pertemuan Warga: Dilaksanakan berkala menyesuaikan agenda warga, diupayakan rutin setiap 3 bulan sekali.',
        ],
      },
    ],
  },
  {
    id: 'ad-bab-7',
    docType: 'AD',
    bab: 'BAB VII',
    title: 'Keuangan dan Kekayaan',
    articles: [
      {
        pasal: 'Pasal 13 & 14 — Sumber Dana & Inventaris',
        points: [
          'Sumber keuangan RT diperoleh dari: (1) Iuran Wajib Warga (IPL), (2) Sumbangan sukarela tidak mengikat (Donasi/Jimpitan), dan (3) Hasil usaha lain yang sah dan halal.',
          'Seluruh kekayaan/aset yang dibeli dari kas RT atau hibah pihak ketiga dicatat sebagai inventaris milik warga dan wajib diserahterimakan pada akhir masa jabatan.',
        ],
      },
    ],
  },
  {
    id: 'ad-bab-8-9',
    docType: 'AD',
    bab: 'BAB VIII & IX',
    title: 'Perubahan Anggaran Dasar & Penutup',
    articles: [
      {
        pasal: 'Pasal 15 & 16',
        points: [
          'Perubahan Anggaran Dasar hanya dapat dilakukan melalui Musyawarah Warga dan disetujui oleh 50% + 1 dari peserta yang hadir.',
          'Hal-hal yang belum diatur dalam AD diatur lebih lanjut dalam ART. Anggaran Dasar ini mulai berlaku sejak ditetapkan (26 April 2026) dan berlaku surut terhitung sejak 2 Februari 2026.',
        ],
      },
    ],
  },

  // ===================== ANGGARAN RUMAH TANGGA (ART) =====================
  {
    id: 'art-bab-1',
    docType: 'ART',
    bab: 'BAB I',
    title: 'Tata Tertib Administrasi dan Kependudukan',
    articles: [
      {
        pasal: 'Pasal 1 — Warga Baru dan Pindah',
        points: [
          '1. Warga baru wajib melapor ke Ketua RT dalam 2×24 jam membawa fotokopi KTP & KK (arsip RT), Surat Nikah (bagi pasangan suami istri), serta Surat Pindah dari daerah asal (bagi Warga Tetap).',
          '2. Warga yang akan pindah keluar wilayah RT wajib melapor minimal 3 hari sebelumnya dan melunasi segala kewajiban keuangan (iuran/tunggakan) sebelum diterbitkan Surat Pengantar Pindah.',
        ],
      },
      {
        pasal: 'Pasal 2 — Tamu Wajib Lapor',
        points: [
          '1. Warga yang menerima tamu menginap lebih dari 1×24 jam wajib melaporkan identitas tamu kepada Ketua RT atau petugas keamanan.',
          '2. Warga yang mempekerjakan ART, tukang, atau sopir yang menginap wajib menyerahkan salinan identitas pekerja kepada Sekretaris RT.',
          '3. Tamu lawan jenis yang bukan mahram dilarang menginap atau bertamu melebihi pukul 22.00 WIB, kecuali alasan darurat yang dapat diterima.',
        ],
      },
      {
        pasal: 'Pasal 3 — Sanksi Pelanggaran Tata Tertib',
        points: [
          '1. Pelanggar tata tertib diberikan Surat Peringatan (SP) 1 dan dipertemukan dengan Pengurus RT untuk penyelesaian kekeluargaan & musyawarah.',
          '2. Apabila tidak tercapai kesepakatan, Pengurus RT melimpahkan (eskalasi) ke Pengurus RW, Babinsa & Bhabinkamtibmas.',
        ],
      },
    ],
  },
  {
    id: 'art-bab-2',
    docType: 'ART',
    bab: 'BAB II',
    title: 'Pengelolaan Keuangan dan Iuran (IPL)',
    articles: [
      {
        pasal: 'Pasal 4 — Mekanisme & Besaran Iuran',
        points: [
          'Besaran IPL per bulan: (a) Rp50.000 rumah kosong tidak berpenghuni; (b) Rp100.000 per 1 rumah dihuni; (c) Rp130.000 untuk 2 rumah dijadikan satu; (d) Rp500.000 per 1 rumah untuk tujuan usaha komersial.',
          'Iuran THR dikumpulkan berupa donasi sukarela; iuran proyek RT sesuai kesepakatan Musyawarah Warga.',
          'Jatuh tempo paling lambat tanggal 25 tiap bulan. Diperbolehkan rapel di awal periode (pembayaran di muka), namun dilarang rapel di akhir periode.',
          'Pembayaran melalui transfer rekening resmi RT atau QRIS dengan melampirkan bukti transaksi kepada Bendahara.',
          'Prioritas penggunaan dana: pertemuan warga, iuran rutin & santunan kematian RW 06, insentif petugas kebersihan, kopi & gula petugas keamanan, pembelian/pemeliharaan sarpras, serta dana sosial & kas cadangan.',
        ],
      },
      {
        pasal: 'Pasal 5 — Sanksi Keterlambatan Iuran',
        points: [
          '1. Tunggakan 2 bulan berturut-turut diberikan SP 1; tunggakan 3 bulan berturut-turut diberikan SP 2.',
          '2. Apabila tunggakan belum diselesaikan setelah SP 2, Pengurus RT berhak menunda pelayanan administrasi (surat pengantar) dan pengangkutan sampah di unit tersebut hingga kewajiban dipenuhi.',
        ],
      },
    ],
  },
  {
    id: 'art-bab-3',
    docType: 'ART',
    bab: 'BAB III',
    title: 'Ketertiban Lingkungan, Renovasi, Parkir & Hewan Peliharaan',
    articles: [
      {
        pasal: 'Pasal 6 — Renovasi dan Pembangunan',
        points: [
          '1. Wajib melapor ke Ketua RT untuk memperoleh form perizinan lingkungan (tanda tangan mengetahui tetangga depan, kanan, dan kiri).',
          '2. Material bangunan dilarang ditumpuk di badan jalan >1×24 jam; bila terpaksa tidak boleh melebihi 1/3 badan jalan dan wajib diberi tanda/lampu malam.',
          '3. Aktivitas pengerjaan yang menimbulkan kebisingan dibatasi pukul 08.00 s.d. 17.00 WIB.',
          '4. Pekerja/tukang menginap wajib dilaporkan beserta fotokopi KTP/identitas.',
          '5. Pengerjaan yang memerlukan alat berat (molen, concrete pump, dll.) wajib lapor ke Pengurus RT 3 hari sebelumnya.',
        ],
      },
      {
        pasal: 'Pasal 7 — Parkir dan Lalu Lintas',
        points: [
          '1. Setiap pemilik kendaraan roda empat wajib memiliki garasi/carport.',
          '2. Dilarang parkir permanen di jalan umum yang menghalangi akses kendaraan darurat (Ambulans/Damkar) atau pintu warga.',
          '3. Area Fasos/Fasum dapat digunakan untuk parkir sementara (dilarang parkir tetap/permanen).',
          '4. Acara yang menggunakan jalan umum dan area Fasos/Fasum wajib melapor ke Pengurus RT maksimal 5 hari sebelum acara.',
          '5. Batas kecepatan kendaraan di lingkungan RT maksimal 20 km/jam.',
        ],
      },
      {
        pasal: 'Pasal 8 — Hewan Peliharaan',
        points: [
          '1. Hewan peliharaan tidak boleh berkeliaran bebas tanpa pengawasan.',
          '2. Kotoran hewan di area publik wajib dibersihkan seketika oleh pemilik.',
          '3. Pemilik wajib memastikan suara hewan peliharaan tidak mengganggu ketenangan tetangga.',
        ],
      },
    ],
  },
  {
    id: 'art-bab-4',
    docType: 'ART',
    bab: 'BAB IV',
    title: 'Sosial dan Rukun Kematian',
    articles: [
      {
        pasal: 'Pasal 9 — Dana Sosial dan Kematian',
        points: [
          'Alokasi dana kegiatan pertemuan warga sebesar Rp1.600.000,- per pertemuan.',
          'Iuran/santunan kematian yang disetorkan ke Bendahara RW sebesar Rp200.000,-.',
          'Santunan dana sosial (sakit, kelahiran, kecelakaan) maksimal Rp200.000,- dalam bentuk bingkisan saat menjenguk.',
          'Santunan kematian langsung dari RT kepada keluarga inti yang ditinggalkan berupa makanan/minuman maksimal Rp200.000,-.',
          'Fasilitas RT dipinjamkan secara gratis bagi warga yang mengalami musibah kematian (jika RT belum memiliki, pengurus menyewakan dari Kas RT).',
        ],
      },
    ],
  },
  {
    id: 'art-bab-5',
    docType: 'ART',
    bab: 'BAB V',
    title: 'Penyelesaian Sengketa dan Sanksi',
    articles: [
      {
        pasal: 'Pasal 10 — Mediasi & Jenis Sanksi',
        points: [
          '1. Segala perselisihan antarwarga diselesaikan secara musyawarah kekeluargaan dengan mediasi Ketua RT; jika belum tercapai, dieskalasi ke tingkat RW atau Kelurahan.',
          '2. Jenis sanksi pelanggaran: (a) Teguran Lisan dan Tertulis, (b) Sanksi Administratif (penundaan layanan), (c) Sanksi Sosial (diumumkan dalam rapat warga), dan (d) Pelaporan ke pihak berwajib (untuk tindak pidana).',
        ],
      },
    ],
  },
  {
    id: 'art-bab-6',
    docType: 'ART',
    bab: 'BAB VI',
    title: 'Peraturan & Tata Tertib Pemilihan Pengurus RT (Juklak/Juknis)',
    articles: [
      {
        pasal: 'Pasal 11 — Panitia Pemilihan (Panlih)',
        points: [
          'Dibentuk Ketua RT petahana selambat-lambatnya 1 bulan sebelum masa bakti berakhir melalui musyawarah warga. Anggota Panlih bersifat netral (dilarang mencalonkan diri kecuali mengundurkan diri dari Panlih).',
          'Tugas Panlih: pemutakhiran DPT, verifikasi bakal calon, sosialisasi tata tertib, pemungutan & penghitungan suara, serta Berita Acara Hasil Pemilihan ke Kelurahan.',
        ],
      },
      {
        pasal: 'Pasal 12 — Hak Memilih (DPT)',
        points: [
          'Berhak memilih adalah Warga Tetap ber-KTP/KK setempat: KK dengan Pasangan memiliki 2 suara (Suami & Istri); KK Mandiri (Janda/Duda/Belum Menikah) memiliki 1 suara.',
          'Warga dengan tunggakan iuran >3 bulan tetap memiliki hak suara, namun pelayanan administrasinya ditunda hingga lunas.',
        ],
      },
      {
        pasal: 'Pasal 13 & 14 — Syarat & Mekanisme Pencalonan',
        points: [
          'Syarat calon Ketua RT: WNI, domisili fisik tetap min. 6 bulan berturut-turut, usia min. 21 th atau pernah menikah, pendidikan min. SLTP/sederajat, bukan pengurus partai politik, bersedia menjabat 5 tahun & menandatangani pakta integritas.',
          'Minimal 2 calon; jika hanya 1 calon hingga akhir pendaftaran, diperpanjang 3 hari — jika tetap tunggal dilakukan mekanisme Lawan Kotak Kosong atau Aklamasi Musyawarah.',
        ],
      },
      {
        pasal: 'Pasal 15, 16 & 17 — Pemungutan Suara, Penetapan & Sertijab',
        points: [
          'Surat suara dibagikan paling lambat H-3. Pemungutan suara fleksibel: hadir di pertemuan, Kotak Suara Keliling oleh Panlih, atau diserahkan langsung ke Sekretariat Panlih.',
          'Penghitungan dilakukan terbuka; Ketua RT Terpilih diberi waktu 21 hari kerja menyusun struktur kepengurusan lengkap melalui SK (memprioritaskan penyegaran pengurus).',
          'Sah menjabat setelah terbit SK Lurah; serah terima jabatan wajib menyerahkan stempel RT, Buku Induk Warga & arsip surat, laporan keuangan & sisa kas, serta inventaris barang RT.',
        ],
      },
    ],
  },
  {
    id: 'art-bab-7',
    docType: 'ART',
    bab: 'BAB VII',
    title: 'Penutup Anggaran Rumah Tangga',
    articles: [
      {
        pasal: 'Pasal 18',
        points: [
          'Apabila terdapat kekeliruan dalam Anggaran Rumah Tangga ini akan dilakukan perbaikan di kemudian hari. ART mulai berlaku sejak tanggal ditetapkan (26 April 2026) dan berlaku surut terhitung sejak 2 Februari 2026.',
        ],
      },
    ],
  },
];
