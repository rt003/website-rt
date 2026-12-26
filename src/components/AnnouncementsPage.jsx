import { useMemo, useState } from 'react';
import {
  Search,
  Pin,
  Calendar,
  MapPin,
  FileText,
  X,
  Megaphone,
} from 'lucide-react';
import {
  ANNOUNCEMENT_CATEGORY_META,
  formatDate,
  formatDateTime,
} from '../utils/format';

export default function AnnouncementsPage({ announcements }) {
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return announcements.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        (item.doc_number || '').toLowerCase().includes(q)
      );
    });
  }, [announcements, category, search]);

  const categories = [
    { id: 'all', label: 'Semua' },
    { id: 'pengumuman', label: 'Pengumuman' },
    { id: 'surat_edaran', label: 'Surat Edaran' },
    { id: 'berita', label: 'Berita RT' },
    { id: 'agenda', label: 'Agenda Kegiatan' },
  ];

  return (
    <div className="space-y-6 pb-12">
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Megaphone className="h-4 w-4" />
              <span>Informasi Publik RT 003 / RW 06</span>
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Pengumuman, Surat Edaran & Agenda Kegiatan
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Dapat diakses langsung oleh seluruh warga tanpa perlu login.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau nomor surat..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="mt-5 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                category === c.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Tidak ada informasi yang cocok dengan filter pencarian Anda.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((item) => {
            const cat =
              ANNOUNCEMENT_CATEGORY_META[item.category] ||
              ANNOUNCEMENT_CATEGORY_META.pengumuman;
            return (
              <article
                key={item.id}
                onClick={() => setSelected(item)}
                className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cat.badge}`}
                      >
                        {cat.label}
                      </span>
                      {item.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                          <Pin className="h-3 w-3" />
                          Penting
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">
                      {formatDate(item.published_at)}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-extrabold text-slate-900">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.summary}
                  </p>
                </div>

                <div className="mt-5 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  {item.doc_number && (
                    <p className="flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Nomor: {item.doc_number}</span>
                    </p>
                  )}
                  {item.event_date && (
                    <p className="flex items-center gap-1.5 font-semibold text-amber-700">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Jadwal: {formatDateTime(item.event_date)} WIB</span>
                    </p>
                  )}
                  {item.event_location && (
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-teal-600" />
                      <span>Lokasi: {item.event_location}</span>
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    (
                      ANNOUNCEMENT_CATEGORY_META[selected.category] ||
                      ANNOUNCEMENT_CATEGORY_META.pengumuman
                    ).badge
                  }`}
                >
                  {
                    (
                      ANNOUNCEMENT_CATEGORY_META[selected.category] ||
                      ANNOUNCEMENT_CATEGORY_META.pengumuman
                    ).label
                  }
                </span>
                <h2 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
                  {selected.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Diterbitkan {formatDate(selected.published_at)}
                  {selected.doc_number ? ` • Nomor ${selected.doc_number}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(selected.event_date || selected.event_location) && (
              <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm text-emerald-900">
                {selected.event_date && (
                  <p className="flex items-center gap-2 font-semibold">
                    <Calendar className="h-4 w-4 text-emerald-700" />
                    {formatDateTime(selected.event_date)} WIB
                  </p>
                )}
                {selected.event_location && (
                  <p className="mt-1 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-emerald-700" />
                    {selected.event_location}
                  </p>
                )}
              </div>
            )}

            <div className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {selected.content}
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
