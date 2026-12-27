import { Eye, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { formatDate } from '../utils/format';
import {
  buildMaritalStatementParts,
  formatDeathTimeDisplay,
  formatRt003FullAddress,
  formatSuketRsLines,
  inferTemplateFromRequestType,
  isBelumMenikahRequestType,
} from '../utils/secretariat';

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
    <span className="inline-block rounded bg-amber-100/90 px-1.5 py-0.5 font-sans text-[10.5px] font-semibold italic text-amber-900 ring-1 ring-amber-300/70">
      {text}
    </span>
  );
}

export default function LetterLivePreview({ letterForm, rtProfile, officials }) {
  const tpl = inferTemplateFromRequestType(letterForm.letter_type);
  const isDeathLetter = tpl === 'surat_kematian';
  const isMaritalCert = isBelumMenikahRequestType(letterForm.letter_type);

  const ketuaName =
    officials?.find((o) => o.position?.toLowerCase().includes('ketua'))?.full_name ||
    'Danial Rizqy Fadilah';

  const todayFormatted = formatDate(new Date().toISOString().slice(0, 10));

  const birthSep = isDeathLetter ? ', ' : ' / ';
  const birthInfo =
    letterForm.birth_place?.trim() || letterForm.birth_date
      ? `${letterForm.birth_place?.trim() || '...'}${birthSep}${
          letterForm.birth_date ? formatDate(letterForm.birth_date) : '...'
        }`
      : null;

  const fullAddress = letterForm.house_address?.trim()
    ? formatRt003FullAddress(letterForm.house_address, isDeathLetter)
    : null;

  const suket = formatSuketRsLines(
    letterForm.death_suket_number,
    letterForm.death_suket_date
  );

  const maritalStmt = isMaritalCert
    ? buildMaritalStatementParts({
        marital_cert_variant: letterForm.marital_cert_variant,
        spouse_name: letterForm.spouse_name,
        spouse_event_date: letterForm.spouse_event_date,
      })
    : null;

  const docTitle = isDeathLetter
    ? 'SURAT KETERANGAN KEMATIAN'
    : isMaritalCert
    ? 'SURAT KETERANGAN'
    : tpl === 'surat_keterangan'
    ? (letterForm.letter_type || 'SURAT KETERANGAN').toUpperCase()
    : 'SURAT PENGANTAR';

  // Completeness counter to guide resident
  const checks = isDeathLetter
    ? [
        Boolean(letterForm.applicant_name?.trim()),
        Boolean(letterForm.nik?.trim().length === 16),
        Boolean(letterForm.birth_place?.trim() && letterForm.birth_date),
        Boolean(letterForm.occupation?.trim()),
        Boolean(letterForm.house_address?.trim()),
        Boolean(letterForm.death_date),
        Boolean(letterForm.death_time?.trim()),
        Boolean(letterForm.death_place?.trim()),
      ]
    : isMaritalCert
    ? [
        Boolean(letterForm.applicant_name?.trim()),
        Boolean(letterForm.nik?.trim().length === 16),
        Boolean(letterForm.birth_place?.trim() && letterForm.birth_date),
        Boolean(letterForm.occupation?.trim()),
        Boolean(letterForm.house_address?.trim()),
        Boolean(letterForm.purpose?.trim()),
        ...(maritalStmt?.needsSpouse
          ? [Boolean(letterForm.spouse_name?.trim()), Boolean(letterForm.spouse_event_date)]
          : []),
      ]
    : [
        Boolean(letterForm.applicant_name?.trim()),
        Boolean(letterForm.nik?.trim().length === 16),
        Boolean(letterForm.birth_place?.trim() && letterForm.birth_date),
        Boolean(letterForm.occupation?.trim()),
        Boolean(letterForm.house_address?.trim()),
        Boolean(letterForm.purpose?.trim()),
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-gradient-to-r from-emerald-900 via-teal-800 to-emerald-900 px-5 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
              <Eye className="h-4 w-4 text-emerald-200" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-wide">
                Live Preview Naskah Surat Resmi RT 003
              </p>
              <p className="text-[10.5px] text-emerald-100/90">
                100% sesuai template resmi RT 003 / RW 06 • Otomatis mengikuti isian Anda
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
            className="relative mx-auto select-none overflow-hidden rounded-lg border border-slate-300 bg-white px-5 py-6 text-black shadow-md sm:px-8 sm:py-8"
            style={{
              fontFamily:
                "'Arial Nova Cond', 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif",
            }}
          >
            {/* Diagonal Anti-Forgery Watermark Overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-16 overflow-hidden opacity-[0.08]"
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

            {/* Paper Content (Exact Official Template Typography) */}
            <div className="relative z-0 text-[12px] leading-[1.34] text-black sm:text-[13px]">
              {/* KOP SURAT RESMI RT 003 / RW 06 DENGAN LOGO KOTA TANGERANG */}
              <div className="relative flex min-h-[76px] items-center justify-center sm:min-h-[86px]">
                <img
                  src="./logo-kota-tangerang.png"
                  alt="Logo Kota Tangerang"
                  className="absolute left-0 top-0 h-[66px] w-[66px] object-contain sm:h-[82px] sm:w-[82px]"
                />
                <div className="w-full pl-14 text-center sm:pl-16">
                  <p className="text-[11.5px] font-bold leading-[1.2] sm:text-[13px]">
                    RUKUN TETANGGA (RT) {rtProfile?.rt_number || '003'} RUKUN WARGA (RW){' '}
                    {rtProfile?.rw_number || '06'},
                  </p>
                  <p className="text-[11.5px] font-bold leading-[1.2] sm:text-[13px]">
                    {(rtProfile?.housing_name || 'PERUMAHAN TAMAN CIPONDOH PERMAI').toUpperCase()},
                  </p>
                  <p className="text-[11.5px] font-bold leading-[1.2] sm:text-[13px]">
                    KELURAHAN {(rtProfile?.kelurahan || 'CIPONDOH').toUpperCase()}, KECAMATAN{' '}
                    {(rtProfile?.kecamatan || 'CIPONDOH').toUpperCase()}
                  </p>
                  <p className="text-[11.5px] font-bold leading-[1.2] sm:text-[13px]">
                    {(rtProfile?.kota || 'KOTA TANGERANG').toUpperCase()}, PROVINSI{' '}
                    {(rtProfile?.provinsi || 'BANTEN').toUpperCase()}
                  </p>
                  <div className="h-2 sm:h-2.5" />
                  <p className="text-[10.5px] font-normal leading-[1.22] sm:text-[11.5px]">
                    Sekretariat : {rtProfile?.secretariat_address || 'Jalan Gitar Blok E Nomor 11'}
                  </p>
                  <p className="text-[10.5px] font-normal leading-[1.22] sm:text-[11.5px]">
                    Nomor Handphone : {rtProfile?.phone_ketua || '0812-8853-0574'} (Ketua RT),{' '}
                    {rtProfile?.phone_sekretaris || '0822-19000-662'} (Sekretaris RT)
                  </p>
                </div>
              </div>

              {/* Garis Abu-abu Tunggal (#a0a0a0) Persis Template Word RT 003 */}
              <div className="mb-4 mt-2 h-[2px] w-full bg-[#a0a0a0]" />

              {/* JUDUL & NOMOR SURAT (Bold tanpa garis bawah, persis template) */}
              <div className="mb-3.5 text-center">
                <h3 className="text-[12.5px] font-bold leading-[1.25] sm:text-[13.5px]">
                  {docTitle}
                </h3>
                <p className="text-[12px] font-bold leading-[1.25] sm:text-[13px]">
                  Nomor :{' '}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold italic text-slate-600 ring-1 ring-slate-200">
                    [Diterbitkan Sekretaris RT]
                  </span>
                </p>
              </div>

              {/* PARAGRAF PEMBUKA (Rata kiri-kanan tanpa indent baris pertama) */}
              <p className="mb-3 text-justify">
                Yang bertanda tangan di bawah ini, Ketua RT. 003 RW. 06 Kelurahan Cipondoh,
                Kecamatan Cipondoh, Kota Tangerang, dengan ini menerangkan bahwa:
              </p>

              {/* VARIANT A: SURAT KETERANGAN BELUM MENIKAH / JANDA / DUDA (PERSIS TEMPLATE KET-04) */}
              {isMaritalCert && maritalStmt ? (
                <>
                  <table className="my-2.5 ml-7 w-[calc(100%-1.75rem)] border-collapse sm:ml-9 sm:w-[calc(100%-2.25rem)]">
                    <tbody>
                      <tr>
                        <td className="w-36 py-[1.5px] align-top sm:w-44">Nama</td>
                        <td className="w-3.5 py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.applicant_name?.trim() || (
                            <Placeholder text="Isi Nama Lengkap" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Jenis Kelamin</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">{letterForm.gender || 'Perempuan'}</td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Tempat/Tgl. Lahir</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {birthInfo || <Placeholder text="Isi Tempat & Tanggal Lahir" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Bangsa / Agama</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          Indonesia / {letterForm.religion || 'Islam'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Pekerjaan</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.occupation?.trim() || <Placeholder text="Isi Pekerjaan" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">No. KTP / Kartu Keluarga</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.nik?.trim() || <Placeholder text="Isi 16 Digit NIK" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Alamat</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px] text-justify">
                          {fullAddress || <Placeholder text="Isi Alamat Unit Rumah" />}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-3 text-justify">
                    {maritalStmt.prefix}
                    <strong>{maritalStmt.boldStatus}</strong>
                    {maritalStmt.needsSpouse ? (
                      <>
                        {maritalStmt.afterStatus}
                        {maritalStmt.boldSpouse ? (
                          <strong>{maritalStmt.boldSpouse}</strong>
                        ) : (
                          <Placeholder text="Isi Nama Suami / Istri" />
                        )}
                        {maritalStmt.afterSpouse}
                        {maritalStmt.boldDate ? (
                          <strong>{maritalStmt.boldDate}</strong>
                        ) : (
                          <Placeholder text="Pilih Tanggal" />
                        )}
                        {maritalStmt.suffix}
                      </>
                    ) : (
                      maritalStmt.suffix
                    )}
                  </p>

                  <p className="mt-3 text-justify">
                    Surat Keterangan ini diberikan kepada yang bersangkutan untuk keperluan :
                  </p>

                  <p className="my-3 text-center font-bold">
                    {letterForm.purpose?.trim() ? (
                      <span className="whitespace-pre-line">{letterForm.purpose.trim()}</span>
                    ) : (
                      <Placeholder text="Contoh: Pengurusan IFG Pensiunan / Administrasi Nikah..." />
                    )}
                  </p>

                  <p className="text-justify">
                    Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan
                    sebagaimana mestinya, dan agar pihak yang berwenang dapat memberikan bantuan
                    administratif lebih lanjut.
                  </p>
                </>
              ) : !isDeathLetter ? (
                /* VARIANT B: SURAT PENGANTAR & SURAT KETERANGAN UMUM / DOMISILI */
                <>
                  <table className="my-2 ml-2 w-[calc(100%-0.5rem)] border-collapse">
                    <tbody>
                      <tr>
                        <td className="w-36 py-[1.5px] align-top sm:w-44">Nama</td>
                        <td className="w-3.5 py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.applicant_name?.trim() || (
                            <Placeholder text="Isi Nama Lengkap" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Jenis Kelamin</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">{letterForm.gender || 'Laki-Laki'}</td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Tempat/Tgl. Lahir</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {birthInfo || <Placeholder text="Isi Tempat & Tanggal Lahir" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Bangsa / Agama</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          Indonesia / {letterForm.religion || 'Islam'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Pekerjaan</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.occupation?.trim() || <Placeholder text="Isi Pekerjaan" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Alamat</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px] text-justify">
                          {fullAddress || <Placeholder text="Isi Alamat Unit Rumah" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">No. KTP / Kartu Keluarga</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.nik?.trim() || <Placeholder text="Isi 16 Digit NIK" />}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-3 text-justify">
                    {tpl === 'surat_pengantar'
                      ? 'Adalah benar warga yang bertempat tinggal di wilayah kami. Surat Pengantar ini diberikan kepada yang bersangkutan untuk keperluan:'
                      : 'Adalah benar warga yang bertempat tinggal di wilayah kami. Adapun keterangan yang diberikan adalah sebagai berikut:'}
                  </p>

                  <p className="my-3 text-center font-bold">
                    {letterForm.purpose?.trim() ? (
                      <span className="whitespace-pre-line">{letterForm.purpose.trim()}</span>
                    ) : (
                      <Placeholder text="Tuliskan keperluan surat pada kolom No. 3..." />
                    )}
                  </p>

                  <p className="text-justify">
                    {tpl === 'surat_pengantar'
                      ? 'Demikian surat pengantar ini kami buat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.'
                      : 'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya, dan agar pihak yang berwenang dapat memberikan bantuan administratif lebih lanjut.'}
                  </p>
                </>
              ) : (
                /* VARIANT C: SURAT KETERANGAN KEMATIAN (PERSIS TEMPLATE KET-05) */
                <>
                  {/* I. IDENTITAS JENAZAH */}
                  <div className="mb-1.5 mt-3 ml-3 flex items-baseline font-bold">
                    <span className="inline-block w-6 shrink-0">I.</span>
                    <span>IDENTITAS JENAZAH</span>
                  </div>

                  <table className="mb-3 ml-9 w-[calc(100%-2.25rem)] border-collapse">
                    <tbody>
                      <tr>
                        <td className="w-40 py-[1.5px] align-top sm:w-44">Nama Lengkap</td>
                        <td className="w-3.5 py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.applicant_name?.trim() || (
                            <Placeholder text="Isi Nama Lengkap" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">NIK</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.nik?.trim() || <Placeholder text="Isi 16 Digit NIK" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Jenis Kelamin</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">{letterForm.gender || 'Laki-Laki'}</td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Tempat/Tgl. Lahir</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {birthInfo || <Placeholder text="Isi Tempat & Tanggal Lahir" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Agama</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">{letterForm.religion || 'Islam'}</td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Pekerjaan</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.occupation?.trim() || <Placeholder text="Isi Pekerjaan" />}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Alamat Terakhir</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px] text-justify">
                          {fullAddress || <Placeholder text="Isi Alamat Unit Rumah" />}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* II. KETERANGAN MENINGGAL DUNIA */}
                  <div className="mb-1 mt-3 ml-3 flex items-baseline font-bold">
                    <span className="inline-block w-6 shrink-0">II.</span>
                    <span>KETERANGAN MENINGGAL DUNIA</span>
                  </div>

                  <p className="mb-1.5 ml-9">Telah meninggal dunia pada:</p>

                  <table className="mb-3.5 ml-9 w-[calc(100%-2.25rem)] border-collapse">
                    <tbody>
                      <tr>
                        <td className="w-40 py-[1.5px] align-top sm:w-44">Hari/Tanggal</td>
                        <td className="w-3.5 py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {formatDayDateIndonesian(letterForm.death_date) || (
                            <Placeholder text="Pilih Tanggal Meninggal" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Waktu</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.death_time?.trim() ? (
                            formatDeathTimeDisplay(letterForm.death_time)
                          ) : (
                            <Placeholder text="Isi Waktu (mis: Pukul 06.16 WIB)" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Tempat Meninggal</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {letterForm.death_place?.trim() || (
                            <Placeholder text="Isi Tempat Meninggal" />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">SUKET Kematian Rumah Sakit</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">
                          {suket.line1}
                          {suket.line2 ? (
                            <>
                              <br />
                              {suket.line2}
                            </>
                          ) : null}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-[1.5px] align-top">Penyebab</td>
                        <td className="py-[1.5px] text-center align-top">:</td>
                        <td className="py-[1.5px]">{letterForm.death_cause?.trim() || 'Sakit'}</td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Dua Paragraf Penutup Baku (Persis Template KET-05) */}
                  <p className="mb-2.5 text-justify">
                    Surat keterangan ini dibuat berdasarkan laporan dari pihak keluarga (ahli waris)
                    dan untuk dipergunakan sebagaimana mestinya.
                  </p>
                  <p className="text-justify">
                    Demikian surat keterangan ini kami buat agar dapat digunakan dengan penuh
                    tanggung jawab.
                  </p>
                </>
              )}

              {/* TANGGAL RATA KANAN & BLOK TANDA TANGAN 2 KOLOM (Persis Template RT 003) */}
              <p className="mt-5 text-right">Tangerang, {todayFormatted}</p>

              <div className="mt-1 grid grid-cols-2 gap-4 text-center">
                <div>
                  <p>
                    Mengetahui,
                    <br />
                    Ketua RW. 06
                  </p>
                  <div className="h-14 sm:h-16" />
                  <p>............................................</p>
                </div>
                <div>
                  <p>
                    &nbsp;
                    <br />
                    Ketua RT. 003
                  </p>
                  <div className="flex h-14 items-center justify-center sm:h-16">
                    <span className="rounded border border-dashed border-slate-300 px-2 py-0.5 font-sans text-[8.5px] font-semibold uppercase tracking-wider text-slate-400">
                      Paraf Sekr. • TTD &amp; Stempel RT
                    </span>
                  </div>
                  <p>{ketuaName}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Info Security Footnote */}
          <p className="mt-2.5 flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-slate-600">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              <strong>Catatan:</strong> Ini adalah pratinjau draf resmi RT 003 / RW 06 untuk
              memastikan tidak ada salah ketik pada data variabel Anda. Cetakan resmi tanpa
              watermark akan diterbitkan dan diparaf Sekretaris RT sebelum ditandatangani Ketua RT.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
