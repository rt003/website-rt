import { Eye, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { formatDate } from '../utils/format';
import { inferTemplateFromRequestType } from '../utils/secretariat';

function formatDayDateIndonesian(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

function Placeholder({ text }) {
  return (
    <span className="inline-block rounded bg-amber-100/90 px-1.5 py-0.5 font-sans text-[11px] font-semibold italic text-amber-900 ring-1 ring-amber-300/70">
      {text}
    </span>
  );
}

export default function LetterLivePreview({ letterForm, rtProfile, officials }) {
  const tpl = inferTemplateFromRequestType(letterForm.letter_type);
  const isDeathLetter = tpl === 'surat_kematian';

  const ketuaName =
    officials?.find((o) => o.position?.toLowerCase().includes('ketua'))?.full_name ||
    'Danial Rizqy Fadilah';

  const todayFormatted = formatDate(new Date().toISOString().slice(0, 10));

  const birthInfo =
    letterForm.birth_place?.trim() || letterForm.birth_date
      ? `${letterForm.birth_place?.trim() || '...'}, ${
          letterForm.birth_date ? formatDate(letterForm.birth_date) : '...'
        }`
      : null;

  const fullAddress = letterForm.house_address?.trim()
    ? `${rtProfile?.housing_name || 'Taman Cipondoh Permai'}, ${letterForm.house_address.trim()}, RT. 003 RW. 06, Kel. Cipondoh, Kec. Cipondoh, Kota Tangerang, Banten`
    : null;

  const docTitle = isDeathLetter
    ? 'SURAT KETERANGAN KEMATIAN'
    : tpl === 'surat_keterangan'
    ? (letterForm.letter_type || 'SURAT KETERANGAN').toUpperCase()
    : 'SURAT PENGANTAR';

  // Completeness counter to guide resident
  const checks = [
    Boolean(letterForm.applicant_name?.trim()),
    Boolean(letterForm.nik?.trim().length === 16),
    Boolean(letterForm.birth_place?.trim() && letterForm.birth_date),
    Boolean(letterForm.occupation?.trim()),
    Boolean(letterForm.house_address?.trim()),
    Boolean(letterForm.purpose?.trim()),
    ...(isDeathLetter ? [Boolean(letterForm.death_date)] : []),
  ];
  const filledCount = checks.filter(Boolean).length;
  const totalChecks = checks.length;

  return (
    <div className="space-y-2.5">
      {/* Print-block guard if resident presses Ctrl+P */}
      <div className="hidden rounded-xl border border-amber-300 bg-amber-50 p-4 text-center text-xs font-bold text-amber-900 print:block">
        Pratinjau draf surat di Portal Warga tidak dapat dicetak langsung. Pencetakan surat resmi
        berkop dilakukan oleh Sekretaris RT setelah verifikasi &amp; penomoran.
      </div>

      {/* Main Live Preview Card (hidden on browser print) */}
      <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-slate-100/90 shadow-sm print:hidden">
        {/* Top Preview Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-900 px-4 py-2.5 text-white">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-emerald-300" />
            <div>
              <p className="text-xs font-extrabold tracking-wide">
                Live Preview Naskah Surat RT 003
              </p>
              <p className="text-[10px] text-emerald-100/90">
                Berubah otomatis mengikuti data yang Anda isi
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
              filledCount === totalChecks
                ? 'bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-300/50'
                : 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/50'
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            Kelengkapan: {filledCount}/{totalChecks}
          </span>
        </div>

        {/* Simulated A4 Paper Frame */}
        <div className="p-3 sm:p-5">
          <div
            onContextMenu={(e) => e.preventDefault()}
            className="relative mx-auto select-none overflow-hidden rounded-lg border border-slate-300 bg-white px-5 py-6 text-slate-900 shadow-md sm:px-8 sm:py-8"
            style={{ fontFamily: "'Times New Roman', Georgia, serif" }}
          >
            {/* Diagonal Anti-Forgery Watermark Overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-16 overflow-hidden opacity-[0.085]"
            >
              <p className="-rotate-[28deg] whitespace-nowrap font-sans text-2xl font-black uppercase tracking-[0.22em] text-rose-900 sm:text-3xl">
                DRAF PRATINJAU • BELUM SAH
              </p>
              <p className="-rotate-[28deg] whitespace-nowrap font-sans text-xl font-black uppercase tracking-[0.2em] text-slate-900 sm:text-2xl">
                BELUM DIVERIFIKASI PENGURUS RT 003
              </p>
              <p className="-rotate-[28deg] whitespace-nowrap font-sans text-2xl font-black uppercase tracking-[0.22em] text-rose-900 sm:text-3xl">
                DRAF PRATINJAU • BELUM SAH
              </p>
            </div>

            {/* Paper Content */}
            <div className="relative z-0 text-[12px] leading-relaxed sm:text-[13px]">
              {/* KOP SURAT RESMI RT 003 / RW 06 */}
              <div className="border-b-4 border-double border-slate-900 pb-2.5 text-center leading-snug">
                <p className="text-[13px] font-bold tracking-wide sm:text-[14px]">
                  RUKUN TETANGGA (RT) {rtProfile?.rt_number || '003'} RUKUN WARGA (RW){' '}
                  {rtProfile?.rw_number || '06'},
                </p>
                <p className="text-[11.5px] font-bold sm:text-[12.5px]">
                  {(rtProfile?.housing_name || 'PERUMAHAN TAMAN CIPONDOH PERMAI').toUpperCase()},
                </p>
                <p className="text-[11px] font-bold sm:text-[12px]">
                  KELURAHAN {(rtProfile?.kelurahan || 'CIPONDOH').toUpperCase()}, KECAMATAN{' '}
                  {(rtProfile?.kecamatan || 'CIPONDOH').toUpperCase()}
                </p>
                <p className="text-[11px] font-bold sm:text-[12px]">
                  {(rtProfile?.kota || 'KOTA TANGERANG').toUpperCase()}, PROVINSI{' '}
                  {(rtProfile?.provinsi || 'BANTEN').toUpperCase()}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-700 sm:text-[11px]">
                  Sekretariat : {rtProfile?.secretariat_address || 'Jalan Gitar Blok E Nomor 11'}
                </p>
                <p className="text-[10px] text-slate-700 sm:text-[11px]">
                  Nomor Handphone : {rtProfile?.phone_ketua || '0812-8853-0574'} (Ketua RT),{' '}
                  {rtProfile?.phone_sekretaris || '0822-19000-662'} (Sekretaris RT)
                </p>
              </div>

              {/* JUDUL & NOMOR SURAT */}
              <div className="my-4 text-center">
                <h3 className="text-[13.5px] font-bold tracking-wide underline underline-offset-4 sm:text-[15px]">
                  {docTitle}
                </h3>
                <p className="mt-1 text-[11px] text-slate-700 sm:text-[12px]">
                  Nomor :{' '}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[10.5px] font-semibold italic text-slate-600 ring-1 ring-slate-200">
                    [Diterbitkan oleh Sekretaris RT]
                  </span>
                </p>
              </div>

              {/* ISI SURAT */}
              <p className="mb-2.5 text-justify indent-6">
                Yang bertanda tangan di bawah ini, Ketua RT. 003 RW. 06 Kelurahan Cipondoh,
                Kecamatan Cipondoh, Kota Tangerang, dengan ini menerangkan bahwa:
              </p>

              {!isDeathLetter ? (
                <>
                  <table className="my-2 w-full border-collapse text-[12px] sm:text-[12.5px]">
                    <tbody>
                      <tr>
                        <td className="w-32 py-0.5 align-top sm:w-36">Nama</td>
                        <td className="w-3 py-0.5 align-top">:</td>
                        <td className="py-0.5 font-bold">
                          {letterForm.applicant_name?.trim() || (
                            <Placeholder text="Isi Nama Lengkap" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Jenis Kelamin</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{letterForm.gender || 'Laki-Laki'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Tempat / Tgl. Lahir</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {birthInfo || <Placeholder text="Isi Tempat & Tanggal Lahir" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Bangsa / Agama</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">Indonesia / {letterForm.religion || 'Islam'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Pekerjaan</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {letterForm.occupation?.trim() || <Placeholder text="Isi Pekerjaan" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Alamat</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {fullAddress || <Placeholder text="Isi Alamat Unit Rumah" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">No. KTP / NIK</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5 font-mono text-[11.5px]">
                          {letterForm.nik?.trim() || <Placeholder text="Isi 16 Digit NIK" />}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-2.5 text-justify indent-6">
                    {tpl === 'surat_pengantar'
                      ? 'Adalah benar warga yang bertempat tinggal di wilayah kami. Surat Pengantar ini diberikan kepada yang bersangkutan untuk keperluan:'
                      : 'Adalah benar warga yang bertempat tinggal di wilayah kami. Adapun keterangan yang diberikan adalah sebagai berikut:'}
                  </p>

                  <div className="my-2.5 rounded border border-slate-300 bg-slate-50/70 px-3 py-2 font-bold text-slate-900">
                    {letterForm.purpose?.trim() ? (
                      <span className="whitespace-pre-line">{letterForm.purpose.trim()}</span>
                    ) : (
                      <Placeholder text="Tuliskan keperluan surat secara jelas & lengkap pada kolom No. 4..." />
                    )}
                  </div>

                  <p className="text-justify indent-6">
                    Demikian surat ini kami buat dengan sebenarnya untuk dapat dipergunakan
                    sebagaimana mestinya.
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 font-bold">I. IDENTITAS JENAZAH</p>
                  <table className="my-1.5 w-full border-collapse text-[12px] sm:text-[12.5px]">
                    <tbody>
                      <tr>
                        <td className="w-32 py-0.5 align-top sm:w-36">Nama Lengkap</td>
                        <td className="w-3 py-0.5 align-top">:</td>
                        <td className="py-0.5 font-bold">
                          {letterForm.applicant_name?.trim() || (
                            <Placeholder text="Isi Nama Almarhum/ah" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">NIK</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5 font-mono text-[11.5px]">
                          {letterForm.nik?.trim() || <Placeholder text="Isi 16 Digit NIK" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Jenis Kelamin</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{letterForm.gender || 'Laki-Laki'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Tempat / Tgl. Lahir</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {birthInfo || <Placeholder text="Isi Tempat & Tanggal Lahir" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Agama</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{letterForm.religion || 'Islam'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Pekerjaan</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {letterForm.occupation?.trim() || '-'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Alamat Terakhir</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">
                          {fullAddress || <Placeholder text="Isi Alamat Unit Rumah" />}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-2.5 font-bold">II. KETERANGAN MENINGGAL DUNIA</p>
                  <p className="text-justify">Telah meninggal dunia pada:</p>
                  <table className="my-1.5 w-full border-collapse text-[12px] sm:text-[12.5px]">
                    <tbody>
                      <tr>
                        <td className="w-32 py-0.5 align-top sm:w-36">Hari / Tanggal</td>
                        <td className="w-3 py-0.5 align-top">:</td>
                        <td className="py-0.5 font-semibold">
                          {formatDayDateIndonesian(letterForm.death_date) || (
                            <Placeholder text="Pilih Tanggal Meninggal" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Waktu</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{letterForm.death_time?.trim() || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Tempat Meninggal</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{letterForm.death_place?.trim() || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-0.5 align-top">Penyebab</td>
                        <td className="py-0.5 align-top">:</td>
                        <td className="py-0.5">{letterForm.death_cause?.trim() || 'Sakit'}</td>
                      </tr>
                    </tbody>
                  </table>

                  {letterForm.purpose?.trim() && (
                    <p className="mt-2 text-justify indent-6">{letterForm.purpose.trim()}</p>
                  )}

                  <p className="mt-2 text-justify indent-6">
                    Surat keterangan ini dibuat berdasarkan laporan dari pihak keluarga (ahli waris)
                    agar dapat dipergunakan sebagaimana mestinya dengan penuh tanggung jawab.
                  </p>
                </>
              )}

              {/* BLOK TANDA TANGAN */}
              <div className="mt-6 grid grid-cols-2 gap-4 text-center text-[11.5px] sm:text-[12.5px]">
                <div>
                  <p>
                    Mengetahui,
                    <br />
                    Ketua RW. 06
                  </p>
                  <div className="my-5 flex items-center justify-center">
                    <span className="rounded border border-dashed border-slate-300 px-2 py-1 font-sans text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      TTD &amp; Stempel RW
                    </span>
                  </div>
                  <p className="font-bold underline underline-offset-2">Willy F. Jassin</p>
                </div>
                <div>
                  <p>
                    Tangerang, {todayFormatted}
                    <br />
                    Ketua RT. 003
                  </p>
                  <div className="my-5 flex items-center justify-center">
                    <span className="rounded border border-dashed border-slate-300 px-2 py-1 font-sans text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      Paraf Sekr. • TTD &amp; Stempel RT
                    </span>
                  </div>
                  <p className="font-bold underline underline-offset-2">{ketuaName}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Info Security Footnote */}
          <p className="mt-2.5 flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-600">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              <strong>Catatan:</strong> Ini adalah pratinjau draf untuk memastikan tidak ada salah
              ketik pada biodata &amp; keperluan Anda. Dokumen resmi tanpa watermark akan dicetak
              dan diparaf Sekretaris RT sebelum ditandatangani Ketua RT.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
