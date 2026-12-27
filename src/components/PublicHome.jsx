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
} from 'lucide-react';
import {
  ANNOUNCEMENT_CATEGORY_META,
  formatDate,
  formatRupiah,
  formatWhatsAppLink,
} from '../utils/format';

export default function PublicHome({
  rtProfile,
  officials,
  announcements,
  cashSummary,
  canViewCash,
  onNavigate,
  onOpenAuth,
  user,
}) {
  const totalPopulation = (rtProfile?.total_male || 0) + (rtProfile?.total_female || 0);
  const topAnnouncements = announcements.slice(0, 3);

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
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Home className="h-5 w-5" />
            </div>
            <p className="mt-4 text-3xl font-extrabold text-slate-900">
              {rtProfile?.total_kk ?? 0}
            </p>
            <p className="text-sm font-medium text-slate-500">Kepala Keluarga (KK)</p>
          </div>

          <div className="rounded-2xl border border-teal-100 bg-white p-5 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Users className="h-5 w-5" />
            </div>
            <p className="mt-4 text-3xl font-extrabold text-slate-900">{totalPopulation}</p>
            <p className="text-sm font-medium text-slate-500">Total Penduduk (Jiwa)</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
              <Users className="h-5 w-5" />
            </div>
            <p className="mt-4 text-3xl font-extrabold text-slate-900">
              {rtProfile?.total_male ?? 0}
            </p>
            <p className="text-sm font-medium text-slate-500">Warga Laki-laki</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Users className="h-5 w-5" />
            </div>
            <p className="mt-4 text-3xl font-extrabold text-slate-900">
              {rtProfile?.total_female ?? 0}
            </p>
            <p className="text-sm font-medium text-slate-500">Warga Perempuan</p>
          </div>
        </div>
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
                  onClick={() => onNavigate('pengumuman')}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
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

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {officials.map((off) => {
            const wa = formatWhatsAppLink(off.phone);
            return (
              <div
                key={off.id}
                className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm"
              >
                <div>
                  <span className="inline-block rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    {off.position}
                  </span>
                  <h3 className="mt-3 text-base font-extrabold text-slate-900">
                    {off.full_name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    {off.house_address}
                  </p>
                </div>

                {wa ? (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Hubungi via WhatsApp</span>
                  </a>
                ) : (
                  <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-center text-xs font-medium text-slate-500">
                    Koordinasi via Sekretariat RT
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
