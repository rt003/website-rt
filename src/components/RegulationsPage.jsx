import { useMemo, useState } from 'react';
import {
  BookOpen,
  Scale,
  ShieldCheck,
  AlertCircle,
  Search,
  Download,
  ChevronDown,
  ChevronUp,
  MapPin,
  FileText,
  Sparkles,
  CheckCircle2,
  Landmark,
  Clock,
  Wallet,
  Hammer,
  Car,
  HeartHandshake,
} from 'lucide-react';
import { AD_ART_CHAPTERS, QUICK_RULES } from '../data/adArtData';

const QUICK_ICONS = {
  'lapor-warga': CheckCircle2,
  tamu: Clock,
  ipl: Wallet,
  renovasi: Hammer,
  parkir: Car,
  sosial: HeartHandshake,
};

const QUICK_TONE_CLASSES = {
  emerald: {
    wrap: 'border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/50',
    icon: 'bg-emerald-100 text-emerald-700',
    pill: 'bg-emerald-100 text-emerald-800',
  },
  teal: {
    wrap: 'border-teal-200/80 bg-gradient-to-br from-white to-teal-50/50',
    icon: 'bg-teal-100 text-teal-700',
    pill: 'bg-teal-100 text-teal-800',
  },
  amber: {
    wrap: 'border-amber-200/80 bg-gradient-to-br from-white to-amber-50/50',
    icon: 'bg-amber-100 text-amber-800',
    pill: 'bg-amber-100 text-amber-900',
  },
  sky: {
    wrap: 'border-sky-200/80 bg-gradient-to-br from-white to-sky-50/50',
    icon: 'bg-sky-100 text-sky-700',
    pill: 'bg-sky-100 text-sky-800',
  },
  rose: {
    wrap: 'border-rose-200/80 bg-gradient-to-br from-white to-rose-50/50',
    icon: 'bg-rose-100 text-rose-700',
    pill: 'bg-rose-100 text-rose-800',
  },
};

export default function RegulationsPage({ rtProfile }) {
  const [docFilter, setDocFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [openIds, setOpenIds] = useState(
    () => new Set(['ad-bab-3', 'ad-bab-4', 'art-bab-1', 'art-bab-2', 'art-bab-3'])
  );

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return AD_ART_CHAPTERS.filter((ch) => {
      if (docFilter !== 'ALL' && ch.docType !== docFilter) return false;
      if (!q) return true;
      const inTitle =
        ch.bab.toLowerCase().includes(q) || ch.title.toLowerCase().includes(q);
      const inArticles = ch.articles.some(
        (a) =>
          a.pasal.toLowerCase().includes(q) ||
          a.points.some((p) => p.toLowerCase().includes(q))
      );
      return inTitle || inArticles;
    });
  }, [docFilter, search]);

  const toggleChapter = (id) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setOpenIds(new Set(filteredChapters.map((c) => c.id)));
  };

  const collapseAll = () => {
    setOpenIds(new Set());
  };

  const jumpToChapter = (id) => {
    setOpenIds((prev) => new Set(prev).add(id));
    const el = document.getElementById(`reg-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const adCount = AD_ART_CHAPTERS.filter((c) => c.docType === 'AD').length;
  const artCount = AD_ART_CHAPTERS.filter((c) => c.docType === 'ART').length;

  return (
    <div className="space-y-8 pb-14">
      {/* Executive Legal Hero Header */}
      <section className="aurora-hero relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-800 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-11">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-emerald-300/15 blur-3xl" />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-50 backdrop-blur-sm">
              <Landmark className="h-3.5 w-3.5 text-emerald-200" />
              <span>Pedoman Konstitusional Resmi • RT 003 / RW 06</span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
              Anggaran Dasar & Anggaran Rumah Tangga
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-emerald-100/95">
              Peraturan bersama warga{' '}
              <strong>{rtProfile?.housing_name || 'Perumahan Taman Cipondoh Permai'}</strong>,
              Kelurahan Cipondoh, Kota Tangerang — disusun demi kehidupan bertetangga yang
              tertib hukum, aman, transparan, dan berlandaskan semangat gotong royong.
            </p>

            {/* Legal Metadata Strip */}
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 font-semibold text-emerald-50">
                Ditetapkan: <strong>26 April 2026</strong>
              </span>
              <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 font-semibold text-emerald-50">
                Berlaku Surut: <strong>2 Februari 2026</strong>
              </span>
              <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 font-semibold text-emerald-50">
                Cakupan: <strong>AD (16 Pasal) • ART (18 Pasal)</strong>
              </span>
            </div>
          </div>

          {/* Official PDF Download Box */}
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md lg:col-span-4">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-200">
              <FileText className="h-4 w-4" />
              <span>Dokumen PDF Resmi (Final)</span>
            </div>
            <p className="mt-1.5 text-xs text-emerald-100/90">
              Unduh atau baca naskah lengkap bertanda tangan Ketua RT 003, Sekretaris RT 003,
              dan Ketua RW 06:
            </p>
            <div className="mt-4 space-y-2.5">
              <a
                href="./dokumen/Anggaran-Dasar-RT003-Final.pdf"
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-emerald-900 shadow-sm transition hover:bg-emerald-50"
              >
                <span className="flex items-center gap-2">
                  <Download className="h-4 w-4 text-emerald-700" />
                  Anggaran Dasar (AD) — PDF
                </span>
                <span className="text-[10px] font-bold text-emerald-600">5 Hal</span>
              </a>
              <a
                href="./dokumen/Anggaran-Rumah-Tangga-RT003-Final.pdf"
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-between rounded-xl border border-white/25 bg-emerald-950/35 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-950/55"
              >
                <span className="flex items-center gap-2">
                  <Download className="h-4 w-4 text-emerald-200" />
                  Anggaran Rumah Tangga (ART) — PDF
                </span>
                <span className="text-[10px] font-bold text-emerald-200">8 Hal</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Rules Highlights (6 Executive Cards) */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ringkasan Praktis untuk Warga</span>
            </div>
            <h2 className="mt-0.5 text-xl font-extrabold text-slate-900">
              6 Ketentuan Penting Wajib Tahu di RT 003
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Intisari tata tertib sehari-hari dari AD & ART Final
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_RULES.map((rule) => {
            const Icon = QUICK_ICONS[rule.id] || Scale;
            const tone = QUICK_TONE_CLASSES[rule.tone] || QUICK_TONE_CLASSES.emerald;
            return (
              <div
                key={rule.id}
                className={`rounded-2xl border p-5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md ${tone.wrap}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${tone.pill}`}
                  >
                    {rule.highlight}
                  </span>
                </div>
                <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  {rule.badge}
                </p>
                <h3 className="mt-0.5 text-base font-extrabold text-slate-900">{rule.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{rule.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Search & Segmented Filter Bar */}
      <section className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100/90 p-1">
            {[
              { id: 'ALL', label: `Semua (${AD_ART_CHAPTERS.length} BAB)` },
              { id: 'AD', label: `Anggaran Dasar (${adCount} BAB)` },
              { id: 'ART', label: `Anggaran Rumah Tangga (${artCount} BAB)` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDocFilter(tab.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  docFilter === tab.id
                    ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-100'
                    : 'text-slate-600 hover:text-emerald-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2 min-w-[240px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pasal: parkir, renovasi, IPL, tamu, DPT..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </div>
            <button
              type="button"
              onClick={expandAll}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Buka Semua
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Ringkas
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column Legal Reader: Sticky TOC (Desktop) + Quick Jump Dropdown (Mobile/Tablet) + Interactive Accordion */}
      <section className="grid items-start gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Mobile & Tablet Quick Jump BAB Selector (< lg) */}
        <div className="rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-sm lg:hidden">
          <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
            <BookOpen className="h-3.5 w-3.5" />
            Lompat Cepat ke BAB ({filteredChapters.length})
          </label>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) jumpToChapter(e.target.value);
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 focus:border-emerald-500 focus:bg-white focus:outline-none"
          >
            <option value="">-- Pilih BAB untuk langsung membaca --</option>
            {filteredChapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                [{ch.docType}] {ch.bab} — {ch.title}
              </option>
            ))}
          </select>
        </div>

        {/* Sticky Table of Contents (Desktop) */}
        <aside className="hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-20 lg:col-span-4 lg:block">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <BookOpen className="h-4 w-4 text-emerald-700" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Daftar Isi BAB ({filteredChapters.length})
            </h3>
          </div>
          <nav className="mt-3 max-h-[62vh] space-y-1 overflow-y-auto pr-1">
            {filteredChapters.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => jumpToChapter(ch.id)}
                className="flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition hover:bg-emerald-50"
              >
                <span
                  className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                    ch.docType === 'AD'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  {ch.docType}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-slate-800">{ch.bab}</span>
                  <span className="block truncate text-[11px] text-slate-500">{ch.title}</span>
                </span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Accordion Chapters */}
        <div className="space-y-3 lg:col-span-8">
          {filteredChapters.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Tidak ditemukan pasal atau ketentuan yang cocok dengan kata kunci{' '}
              <strong>"{search}"</strong>.
            </div>
          ) : (
            filteredChapters.map((ch) => {
              const isOpen = openIds.has(ch.id) || Boolean(search.trim());
              const isAD = ch.docType === 'AD';

              return (
                <article
                  key={ch.id}
                  id={`reg-${ch.id}`}
                  className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs transition hover:border-emerald-200"
                >
                  <button
                    type="button"
                    onClick={() => toggleChapter(ch.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-slate-50/80"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                          isAD
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-teal-100 text-teal-800'
                        }`}
                      >
                        {ch.docType}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                          {isAD ? 'Anggaran Dasar' : 'Anggaran Rumah Tangga'} • {ch.bab}
                        </p>
                        <h3 className="text-base font-extrabold text-slate-900">{ch.title}</h3>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 sm:inline-block">
                        {ch.articles.length} bagian
                      </span>
                      <span className="rounded-lg bg-slate-100 p-1.5 text-slate-500">
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-slate-100 bg-slate-50/40 px-5 py-5">
                      {ch.articles.map((art) => (
                        <div
                          key={art.pasal}
                          className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs"
                        >
                          <div className="flex items-center gap-2">
                            <Scale className="h-4 w-4 text-emerald-600" />
                            <h4 className="text-sm font-extrabold text-slate-900">
                              {art.pasal}
                            </h4>
                          </div>
                          <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
                            {art.points.map((pt, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Fasos/Fasum Parking & Mediation Cards */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 text-emerald-800">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100">
              <MapPin className="h-5 w-5 text-emerald-700" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Lokasi Parkir Sementara Fasos / Fasum
              </h3>
              <p className="text-xs text-emerald-700">Sesuai ART Bab III Pasal 7 ayat 3</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs text-slate-700">
            {[
              'Fasos & Fasum RT 003: lokasi di sebelah rumah Jl. Gitar Blok F No. 14',
              'Fasos & Fasum Jl. Simponi Raya: lokasi di sebelah rumah Blok F/1 atau Blok K32',
              'Fasos & Fasum Jl. Simponi I: lokasi dekat lapangan basket dan lapangan tenis',
            ].map((loc) => (
              <li
                key={loc}
                className="flex items-start gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-emerald-100"
              >
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{loc}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/90 to-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 text-amber-900">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100">
              <AlertCircle className="h-5 w-5 text-amber-700" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Penyelesaian Sengketa & Kontak Pengurus
              </h3>
              <p className="text-xs text-amber-800">Sesuai ART Bab V Pasal 10</p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-700">
            Segala perselisihan antarwarga diselesaikan terlebih dahulu secara{' '}
            <strong>musyawarah kekeluargaan dengan mediasi Ketua RT</strong>. Apabila mediasi
            di tingkat RT belum tercapai, permasalahan akan dieskalasi ke tingkat RW 06,
            Kelurahan Cipondoh, Babinsa, atau Bhabinkamtibmas.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl bg-white p-3.5 text-xs ring-1 ring-amber-100 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Ketua RT 003</p>
              <p className="font-bold text-slate-900">
                {rtProfile?.phone_ketua || '0812-8853-0574'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Sekretaris RT 003</p>
              <p className="font-bold text-slate-900">
                {rtProfile?.phone_sekretaris || '0822-19000-662'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Official Document Ratification Block */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">
          Pengesahan Dokumen Resmi
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Ditetapkan di Cipondoh, Kota Tangerang pada tanggal <strong>26 April 2026</strong>{' '}
          (berlaku surut sejak 2 Februari 2026)
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { role: 'Sekretaris RT 003', name: 'Ade Septian' },
            { role: 'Ketua RT 003', name: 'Danial Rizqy Fadilah' },
            { role: 'Mengetahui, Ketua RW 06', name: 'Willy F. Jassin' },
          ].map((sig) => (
            <div
              key={sig.name}
              className="rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-4"
            >
              <p className="text-[11px] font-semibold text-slate-500">{sig.role}</p>
              <p className="mt-2 text-sm font-extrabold text-slate-900">{sig.name}</p>
              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Disahkan
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
