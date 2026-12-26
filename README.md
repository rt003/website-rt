# Portal Resmi RT 003 / RW 06 — Perumahan Taman Cipondoh Permai

Website resmi **Rukun Tetangga 003 / Rukun Warga 06**, Perumahan Taman Cipondoh Permai, Kelurahan Cipondoh, Kecamatan Cipondoh, Kota Tangerang, Provinsi Banten.

Dibangun menggunakan **React + Vite + Tailwind CSS** dan **Supabase** (PostgreSQL + Authentication + Row-Level Security), serta dipublikasikan melalui **GitHub Pages**.

## Model Akses & Privasi Data

1. **Publik (Tanpa Login)**
   - Beranda, Profil RT 003/06, Susunan Pengurus (KEP-01/SK-RT/II/2026), dan Statistik Kependudukan agregat
   - Pengumuman, Berita RT, Surat Edaran, dan Agenda Kegiatan
   - Transparansi Buku Kas RT (pemasukan/pengeluaran agregat tanpa rincian tunggakan pribadi) serta Info Tarif IPL (ART Pasal 4)
   - Ringkasan AD/ART & Tata Tertib Lingkungan
2. **Portal Warga (Wajib Login — Privat per Keluarga/Akun)**
   - Data Rumah & Daftar Anggota Keluarga sendiri
   - Status tagihan, tunggakan, riwayat bayar IPL rumah sendiri & konfirmasi transfer/QRIS
   - Pengajuan Surat Pengantar / Surat Keterangan daring & pemantauan status
   - Lapor Tamu Menginap (>1×24 jam), Warga Baru/Pindah, ART/Tukang, serta Pengaduan/Aspirasi
3. **Panel Admin Pengurus (Wajib Login Role `pengurus`)**
   - Pembaruan profil & statistik kependudukan RT
   - CRUD Pengumuman, Surat Edaran & Agenda Kegiatan
   - Pencatatan Buku Kas RT
   - Manajemen Unit Rumah/KK, verifikasi akun warga & penetapan peran pengurus
   - Penerbitan tagihan IPL bulanan massal & verifikasi pembayaran/tunggakan
   - Pemrosesan permohonan surat & tanggapan laporan warga

## Menetapkan Akun Pengurus Pertama

Demi keamanan, setiap pendaftaran akun baru otomatis berperan sebagai `warga`. Untuk menjadikan akun pertama Anda sebagai **Pengurus (Admin)**:

1. Daftar akun melalui tombol **Masuk / Daftar** di website.
2. Buka **Supabase Dashboard → SQL Editor** pada proyek `website-rt-003`, lalu jalankan:

```sql
update public.profiles
set role = 'pengurus', is_verified = true
where email = 'email-pengurus@contoh.com';
```

3. Muat ulang halaman website — menu **Panel Admin** akan langsung muncul. Pengurus lain (Sekretaris, Bendahara, Seksi Kegiatan) selanjutnya dapat diangkat langsung dari menu **Panel Admin → Warga & Akun**.

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Salin `.env.example` menjadi `.env` lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
