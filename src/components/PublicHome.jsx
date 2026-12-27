import { useState } from 'react';
import {
  Users,
  Home,
  MapPin,
  Phone,
  Calendar,
  ArrowRight,
  ShieldCheck,
  Lock,
  Megaphone,
  Wallet,
  FileText,
  MessageCircle,
  CheckCircle2,
  UserCheck,
  HeartHandshake,
  X,
} from 'lucide-react';
import {
  ANNOUNCEMENT_CATEGORY_META,
  formatDate,
  formatRupiah,
  formatWhatsAppLink,
} from '../utils/format';
import { useModalBehavior } from '../utils/useModalBehavior';

const OFFICIAL_CARD_PALETTES = [
  {
    header: 'from-[#e25728] via-[#d2386c] to-[#9b2c86]',
    avatar: 'from-[#e25728] to-[#c92f68]',
    portraitBg: 'from-rose-50 via-amber-50/50 to-fuchsia-100/70',
    silhouette: 'text-rose-300/75',
    pill: 'bg-rose-50 text-rose-800 ring-rose-200/90',
  },
  {
    header: 'from-[#6336c4] via-[#4f46e5] to-[#3b5bdb]',
    avatar: 'from-[#6336c4] to-[#4338ca]',
    portraitBg: 'from-indigo-50 via-violet-50/60 to-sky-100/70',
    silhouette: 'text-indigo-300/75',
    pill: 'bg-indigo-50 text-indigo-800 ring-indigo-200/90',
  },
  {
    header: 'from-[#1f8a65] via-[#177e7a] to-[#1e6a82]',
    avatar: 'from-[#1f8a65] to-[#166d6b]',
    portraitBg: 'from-emerald-50 via-teal-50/60 to-cyan-100/70',
    silhouette: 'text-emerald-300/75',
    pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200/90',
  },
  {
    header: 'from-[#c72c6c] via-[#9c2b8c] to-[#6b34b8]',
    avatar: 'from-[#c72c6c] to-[#7a2ea6]',
    portraitBg: 'from-fuchsia-50 via-pink-50/60 to-violet-100/70',
    silhouette: 'text-fuchsia-300/75',
    pill: 'bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200/90',
  },
];

function getPersonInitials(name = '') {
  const words = String(name)
    .trim()
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w));
  if (words.length === 0) return 'RT';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export default function PublicHome({
  rtProfile,
  officials,
  announcements,
  cashSummary,
  canViewCash,
  onNavigate,
  onOpenAnnouncement,
  onOpenAuth,
  user,
}) {
  const maleCount = rtProfile?.total_male ?? 0;
  const femaleCount = rtProfile?.total_female ?? 0;
  const totalPopulation = maleCount + femaleCount;
  const malePct = totalPopulation > 0 ? Math.round((maleCount / totalPopulation) * 100) : 50;
  const femalePct = totalPopulation > 0 ? 100 - malePct : 50;
  const topAnnouncements = announcements.slice(0, 3);
  const [previewOfficial, setPreviewOfficial] = useState(null);

  useModalBehavior(Boolean(previewOfficial), () => setPreviewOfficial(null));

  return (
    <div className="space-y-12 pb-12">
      {/* Hero */}
      <section className="aurora-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-emerald-300/15 blur-3xl" />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-50 backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-200" />
              <span>
                Portal Resmi Warga • Masa Bakti {rtProfile?.term_period || '2026–2031'}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Rukun Tetangga {rtProfile?.rt_number || '003'} / RW {rtProfile?.rw_number || '06'}
            </h1>
            <p className="mt-2 text-lg font-semibold text-emerald-100 sm:text-xl">
              {rtProfile?.housing_name || 'Perumahan Taman Cipondoh Permai'}
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-emerald-50/90 sm:text-base">
              Kelurahan {rtProfile?.kelurahan || 'Cipondoh'}, Kecamatan{' '}
              {rtProfile?.kecamatan || 'Cipondoh'}, {rtProfile?.kota || 'Kota Tangerang'},{' '}
              {rtProfile?.provinsi || 'Banten'}. Mewujudkan lingkungan yang aman, tertib,
              transparan, dan berlandaskan semangat gotong royong.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => (user ? onNavigate('portal-warga') : onOpenAuth('login'))}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-800 shadow-md transition hover:bg-emerald-50"
              >
                <Lock className="h-4 w-4" />
                <span>{user ? 'Buka Portal Warga' : 'Masuk Portal Warga'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('keuangan')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <Wallet className="h-4 w-4" />
                <span>Transparansi Kas RT</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pengumuman')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-emerald-900/30 px-4 py-3 text-sm font-semibold text-emerald-50 transition hover:bg-emerald-900/50"
              >
                <Megaphone className="h-4 w-4" />
                <span>Pengumuman & Agenda</span>
              </button>
            </div>
          </div>

          {/* Quick Info Card */}
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md lg:col-span-4">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
              Sekretariat & Kontak Cepat
            </p>
            <div className="mt-3 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
                <div>
                  <p className="font-semibold text-white">
                    {rtProfile?.secretariat_address || 'Jalan Gitar Blok E Nomor 11'}
                  </p>
                  <p className="text-xs text-emerald-100">
                    SK Pengurus: {rtProfile?.sk_number || 'KEP-01/SK-RT/II/2026'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-emerald-200" />
                <div className="text-xs">
                  <p className="text-emerald-100">Ketua RT: <strong className="text-white">{rtProfile?.phone_ketua}</strong></p>
                  <p className="text-emerald-100">Sekretaris: <strong className="text-white">{rtProfile?.phone_sekretaris}</strong></p>
                </div>
              </div>
              <div className="border-t border-white/15 pt-3">
                {canViewCash ? (
                  <>
                    <p className="text-xs text-emerald-100">Saldo Kas RT Tercatat</p>
                    <p className="mt-0.5 text-xl font-extrabold text-white">
                      {formatRupiah(cashSummary.balance)}
                    </p>
                  </>
                ) : (
                  <div className="flex items-start gap-2">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
                    <div className="text-xs">
                      <p className="font-bold text-white">Laporan Kas RT Terbatas</p>
                      <p className="text-emerald-100">
                        Khusus warga RT 003 terverifikasi (wajib masuk akun)
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Aggregate Demographics (Public, Non-Confidential) */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Statistik Kependudukan RT 003 / RW 06
            </h2>
            <p className="text-sm text-slate-500">
              Data agregat non-pribadi tersinkronisasi otomatis dari basis data Warga &amp; KK •
              Pembaruan {rtProfile?.stats_period || 'Terbaru'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Terbuka untuk Umum
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="group relative overflow-hidden rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-500 to-rose-500" />
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70">
                <Home className="h-5 w-5" />
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                Unit Aktif
              </span>
            </div>
            <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">
              {rtProfile?.total_kk ?? 0}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-600">Kepala Keluarga (KK)</p>
          </div>

          <div className="group relative overflow-hidden rounded-2xl border border-teal-100 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-600 to-teal-500" />
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                <Users className="h-5 w-5" />
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                Total Jiwa
              </span>
            </div>
            <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">
              {totalPopulation}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-600">Total Penduduk Aktif</p>
          </div>

          <div className="group relative overflow-hidden rounded-2xl border border-sky-100 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 to-indigo-600" />
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/70">
                <UserCheck className="h-5 w-5" />
              </div>
              {totalPopulation > 0 && (
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-700">
                  {malePct}%
                </span>
              )}
            </div>
            <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">
              {maleCount}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-600">Warga Laki-laki</p>
          </div>

          <div className="group relative overflow-hidden rounded-2xl border border-teal-100 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-teal-500 to-pink-500" />
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                <HeartHandshake className="h-5 w-5" />
              </div>
              {totalPopulation > 0 && (
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-extrabold text-teal-700">
                  {femalePct}%
                </span>
              )}
            </div>
            <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">
              {femaleCount}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-600">Warga Perempuan</p>
          </div>
        </div>

        {/* Visual Gender Distribution Bar */}
        {totalPopulation > 0 && (
          <div className="mt-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-sky-700">
                Laki-laki: {maleCount} jiwa ({malePct}%)
              </span>
              <span className="text-teal-700">
                Perempuan: {femaleCount} jiwa ({femalePct}%)
              </span>
            </div>
            <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-indigo-600 transition-all duration-500"
                style={{ width: `${malePct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-pink-500 transition-all duration-500"
                style={{ width: `${femalePct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Public vs Private Access Clarity Banner */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
          <div className="flex items-center gap-2 text-emerald-800">
            <Megaphone className="h-5 w-5" />
            <h3 className="text-base font-extrabold">Informasi Terbuka (Tanpa Login)</h3>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Pengunjung umum dapat langsung membaca pengumuman, surat edaran, agenda kegiatan,
            ringkasan AD/ART, susunan pengurus, statistik penduduk agregat, serta ketentuan
            umum tarif IPL.
          </p>
        </div>

        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-6">
          <div className="flex items-center gap-2 text-teal-800">
            <Lock className="h-5 w-5" />
            <h3 className="text-base font-extrabold">Khusus Warga RT 003 (Wajib Login)</h3>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            <strong>Laporan Kas RT</strong> hanya terbuka bagi warga RT 003 yang telah
            diverifikasi Pengurus. Sementara data keluarga, tagihan & tunggakan IPL rumah,
            pengajuan surat, serta laporan tamu bersifat <strong>pribadi</strong> hanya untuk
            pemilik akun & Pengurus RT.
          </p>
        </div>
      </section>

      {/* Latest Announcements */}
      <section>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Pengumuman & Agenda Terbaru
            </h2>
            <p className="text-sm text-slate-500">
              Informasi resmi dari Pengurus RT 003 / RW 06
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pengumuman')}
            className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 hover:text-emerald-800"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {topAnnouncements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada pengumuman yang dipublikasikan.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {topAnnouncements.map((item) => {
              const cat =
                ANNOUNCEMENT_CATEGORY_META[item.category] ||
                ANNOUNCEMENT_CATEGORY_META.pengumuman;
              return (
                <article
                  key={item.id}
                  onClick={() =>
                    onOpenAnnouncement
                      ? onOpenAnnouncement(item.id)
                      : onNavigate('pengumuman')
                  }
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cat.badge}`}
                      >
                        {cat.label}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatDate(item.published_at)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900 group-hover:text-emerald-700">
                      {item.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                      {item.summary}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-emerald-700">
                    <span className="flex items-center gap-1 truncate text-slate-500">
                      {item.event_date ? (
                        <>
                          <Calendar className="h-3.5 w-3.5 text-amber-600" />
                          {formatDate(item.event_date)}
                        </>
                      ) : (
                        <>
                          <FileText className="h-3.5 w-3.5 text-emerald-600" />
                          {item.doc_number || 'Info Resmi RT'}
                        </>
                      )}
                    </span>
                    <span className="shrink-0">Baca →</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Officials Structure */}
      <section>
        <div className="mb-5">
          <h2 className="text-xl font-extrabold text-slate-900">
            Susunan Pengurus RT 003 / RW 06
          </h2>
          <p className="text-sm text-slate-500">
            Berdasarkan {rtProfile?.sk_number || 'KEP-01/SK-RT/II/2026'} — Masa Bakti{' '}
            {rtProfile?.term_period || '2 Februari 2026 – 2 Februari 2031'}
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {officials.map((off, idx) => {
            const wa = formatWhatsAppLink(off.phone);
            const palette = OFFICIAL_CARD_PALETTES[idx % OFFICIAL_CARD_PALETTES.length];
            const initials = getPersonInitials(off.full_name);
            return (
              <div
                key={off.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg"
              >
                {/* Top Colorful Accent Bar */}
                <div className={`h-1.5 w-full bg-gradient-to-r ${palette.header}`} />

                <div className="flex flex-1 flex-col items-center px-5 pb-4 pt-4 text-center">
                  {/* 1. JABATAN (Paling Atas) */}
                  <span
                    className={`inline-flex items-center rounded-full px-3.5 py-1 text-xs font-extrabold tracking-wide ring-1 ${palette.pill}`}
                  >
                    {off.position}
                  </span>

                  {/* 2. FOTO FORMAL POTRET 4:5 (Di Bawah Jabatan & Di Atas Nama) */}
                  <div className="mt-3.5 w-full max-w-[190px]">
                    <div
                      onClick={() => {
                        if (off.photo_url) setPreviewOfficial(off);
                      }}
                      title={off.photo_url ? `Klik untuk memperbesar foto ${off.full_name}` : off.full_name}
                      className={`relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b ${palette.portraitBg} shadow-inner ring-4 ring-slate-50 ${
                        off.photo_url ? 'cursor-zoom-in' : ''
                      }`}
                    >
                      {off.photo_url ? (
                        <>
                          <img
                            src={off.photo_url}
                            alt={`Foto formal ${off.full_name} (${off.position})`}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]"
                          />
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/20 to-transparent" />
                        </>
                      ) : (
                        <>
                          {/* Formal Executive Suit/Shoulders Silhouette Backdrop */}
                          <svg
                            viewBox="0 0 200 250"
                            aria-hidden="true"
                            className={`absolute inset-x-0 bottom-0 h-[86%] w-full ${palette.silhouette}`}
                            fill="currentColor"
                          >
                            <circle cx="100" cy="82" r="38" opacity="0.45" />
                            <path
                              d="M24 250 C26 178, 60 150, 100 150 C140 150, 174 178, 176 250 Z"
                              opacity="0.55"
                            />
                            {/* Formal V-collar / tie accent */}
                            <path
                              d="M84 152 L100 196 L116 152 L106 150 L100 176 L94 150 Z"
                              fill="#ffffff"
                              opacity="0.65"
                            />
                          </svg>

                          {/* Crisp Initials Medallion */}
                          <div className="relative z-10 flex h-full flex-col items-center justify-center p-4">
                            <div
                              className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/90 bg-gradient-to-br ${palette.avatar} text-lg font-extrabold tracking-tight text-white shadow-md`}
                            >
                              {initials}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 3. NAMA LENGKAP & ALAMAT RUMAH (Di Bawah Foto) */}
                  <h3 className="mt-3.5 text-base font-extrabold leading-snug text-slate-900">
                    {off.full_name}
                  </h3>
                  <p className="mt-1 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{off.house_address}</span>
                  </p>
                </div>

                {/* 4. TOMBOL KONTAK WHATSAPP */}
                <div className="border-t border-slate-100 px-4 py-3.5">
                  {wa ? (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Hubungi via WhatsApp</span>
                    </a>
                  ) : (
                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-center text-xs font-semibold text-slate-500">
                      Koordinasi via Sekretariat RT
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Lightbox Foto Formal Pengurus */}
        {previewOfficial && (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewOfficial(null)}
            className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="modal-panel-enter relative w-full max-w-sm overflow-hidden rounded-3xl bg-white p-4 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setPreviewOfficial(null)}
                aria-label="Tutup pratinjau foto"
                className="absolute right-5 top-5 z-10 rounded-full bg-slate-900/60 p-1.5 text-white backdrop-blur-xs transition hover:bg-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="aspect-[4/5] w-full overflow-hidden rounded-2xl bg-slate-100">
                <img
                  src={previewOfficial.photo_url}
                  alt={previewOfficial.full_name}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="mt-3.5 text-center">
                <span className="inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-extrabold text-emerald-800">
                  {previewOfficial.position}
                </span>
                <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                  {previewOfficial.full_name}
                </h3>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  {previewOfficial.house_address}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
