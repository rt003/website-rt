import { useState } from 'react';
import { BookOpen, Scale, ShieldCheck, AlertCircle } from 'lucide-react';

export default function RegulationsPage({ regulations, rtProfile }) {
  const [filter, setFilter] = useState('ALL');

  const filtered = regulations.filter((r) =>
    filter === 'ALL' ? true : r.doc_type === filter
  );

  return (
    <div className="space-y-6 pb-12">
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
          <BookOpen className="h-4 w-4" />
          <span>Pedoman Konstitusional & Tata Tertib Lingkungan</span>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          Anggaran Dasar & Anggaran Rumah Tangga (AD/ART) RT 003
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Ditetapkan pada tanggal 26 April 2026 di Cipondoh, Kota Tangerang (berlaku surut sejak
          2 Februari 2026) dan diketahui Ketua RW 06.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { id: 'ALL', label: 'Semua Ketentuan' },
            { id: 'AD', label: 'Anggaran Dasar (AD)' },
            { id: 'ART', label: 'Anggaran Rumah Tangga (ART)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                filter === tab.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((reg) => (
          <div
            key={reg.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  reg.doc_type === 'AD'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-teal-100 text-teal-800'
                }`}
              >
                {reg.doc_type} • {reg.chapter}
              </span>
              <Scale className="h-4 w-4 text-slate-400" />
            </div>
            <h2 className="mt-3 text-base font-extrabold text-slate-900">{reg.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{reg.summary}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
          <div className="flex items-center gap-2 text-emerald-800">
            <ShieldCheck className="h-5 w-5" />
            <h3 className="text-sm font-extrabold">Lokasi Area Parkir Sementara Fasos/Fasum</h3>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-700">
            <li>Fasos & Fasum RT 003: sebelah rumah Jl. Gitar Blok F No. 14</li>
            <li>Fasos & Fasum Jl. Simponi Raya: sebelah rumah Blok F/1 atau Blok K32</li>
            <li>Fasos & Fasum Jl. Simponi I: dekat lapangan basket & lapangan tenis</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
          <div className="flex items-center gap-2 text-amber-800">
            <AlertCircle className="h-5 w-5" />
            <h3 className="text-sm font-extrabold">Penyelesaian Perselisihan & Kontak</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-700">
            Segala perselisihan antarwarga diselesaikan secara musyawarah kekeluargaan dengan
            mediasi Ketua RT ({rtProfile?.phone_ketua || '0812-8853-0574'}) atau Sekretaris RT (
            {rtProfile?.phone_sekretaris || '0822-19000-662'}) di Sekretariat{' '}
            {rtProfile?.secretariat_address || 'Jl. Gitar Blok E No. 11'}.
          </p>
        </div>
      </div>
    </div>
  );
}
