import { supabase } from '../lib/supabase';
import { formatDate, formatPeriodMonth } from './format';

export const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

export const LETTER_TEMPLATE_META = {
  surat_pengantar: {
    code: 'SP',
    label: 'Surat Pengantar',
    docTitle: 'SURAT PENGANTAR',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  surat_keterangan: {
    code: 'KET',
    label: 'Surat Keterangan (Domisili / Umum)',
    docTitle: 'SURAT KETERANGAN',
    badge: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  surat_kematian: {
    code: 'KET',
    label: 'Surat Keterangan Kematian',
    docTitle: 'SURAT KETERANGAN KEMATIAN',
    badge: 'bg-slate-200 text-slate-800 border-slate-300',
  },
  surat_edaran: {
    code: 'SE',
    label: 'Surat Edaran',
    docTitle: 'SURAT EDARAN',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  surat_undangan: {
    code: 'UND',
    label: 'Surat Undangan Warga',
    docTitle: 'SURAT UNDANGAN',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  surat_keputusan: {
    code: 'KEP',
    label: 'Surat Keputusan Ketua RT',
    docTitle: 'KEPUTUSAN KETUA RT 003 RW 06',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
};

export const MARITAL_CERT_VARIANTS = [
  {
    value: 'belum_menikah',
    label: 'Belum Pernah Menikah (Lajang)',
    needsSpouse: false,
  },
  {
    value: 'janda_meninggal',
    label: 'Belum Pernah Menikah Lagi (Janda — Suami Meninggal)',
    needsSpouse: true,
    spouseLabel: 'Nama Almarhum Suami (beserta bin ...)',
    dateLabel: 'Tanggal Meninggal Suami',
  },
  {
    value: 'duda_meninggal',
    label: 'Belum Pernah Menikah Lagi (Duda — Istri Meninggal)',
    needsSpouse: true,
    spouseLabel: 'Nama Almarhumah Istri (beserta binti ...)',
    dateLabel: 'Tanggal Meninggal Istri',
  },
  {
    value: 'janda_cerai',
    label: 'Belum Pernah Menikah Lagi (Janda — Cerai Hidup)',
    needsSpouse: true,
    spouseLabel: 'Nama Mantan Suami',
    dateLabel: 'Tanggal Perceraian',
  },
  {
    value: 'duda_cerai',
    label: 'Belum Pernah Menikah Lagi (Duda — Cerai Hidup)',
    needsSpouse: true,
    spouseLabel: 'Nama Mantan Istri',
    dateLabel: 'Tanggal Perceraian',
  },
];

export function isBelumMenikahRequestType(letterTypeStr) {
  const s = String(letterTypeStr || '').toLowerCase();
  return s.includes('belum menikah') || s.includes('janda') || s.includes('duda');
}

export function buildMaritalStatementParts(meta = {}) {
  const variant = meta.marital_cert_variant || 'belum_menikah';
  const spouseName = String(meta.spouse_name || '').trim();
  const spouseDate = meta.spouse_event_date ? formatDate(meta.spouse_event_date) : '';
  const prefix =
    'Adalah benar nama tersebut di atas merupakan warga yang bertempat tinggal di wilayah RT 003 RW 06 Kelurahan Cipondoh. Berdasarkan sepengetahuan kami dan data yang ada, dinyatakan dengan sebenar-benarnya bahwa sampai dengan saat ini yang bersangkutan ';

  if (variant === 'janda_meninggal') {
    return {
      prefix,
      boldStatus: 'Belum Pernah Menikah Lagi',
      afterStatus: ' (janda) sejak meninggalnya suami dari yang bersangkutan yang bernama ',
      boldSpouse: spouseName,
      afterSpouse: ' pada tanggal ',
      boldDate: spouseDate,
      suffix: '.',
      needsSpouse: true,
    };
  }
  if (variant === 'duda_meninggal') {
    return {
      prefix,
      boldStatus: 'Belum Pernah Menikah Lagi',
      afterStatus: ' (duda) sejak meninggalnya istri dari yang bersangkutan yang bernama ',
      boldSpouse: spouseName,
      afterSpouse: ' pada tanggal ',
      boldDate: spouseDate,
      suffix: '.',
      needsSpouse: true,
    };
  }
  if (variant === 'janda_cerai' || variant === 'duda_cerai') {
    const labelStatus = variant === 'janda_cerai' ? 'janda' : 'duda';
    return {
      prefix,
      boldStatus: 'Belum Pernah Menikah Lagi',
      afterStatus: ` (${labelStatus}) sejak bercerai dengan `,
      boldSpouse: spouseName,
      afterSpouse: ' pada tanggal ',
      boldDate: spouseDate,
      suffix: '.',
      needsSpouse: true,
    };
  }

  return {
    prefix,
    boldStatus: 'Belum Pernah Menikah',
    afterStatus: '',
    boldSpouse: '',
    afterSpouse: '',
    boldDate: '',
    suffix: '.',
    needsSpouse: false,
  };
}

export function formatSlashBirthInfo(birthInfo) {
  const s = String(birthInfo || '').trim();
  if (!s || s === '-') return '-';
  if (s.includes('/')) return s;
  return s.replace(/,\s*/, ' / ');
}

export function inferTemplateFromRequestType(letterTypeStr) {
  const s = String(letterTypeStr || '').toLowerCase();
  if (s.includes('kematian')) return 'surat_kematian';
  if (s.includes('domisili') || s.includes('belum menikah') || s.includes('keterangan')) {
    return 'surat_keterangan';
  }
  return 'surat_pengantar';
}

export const LETTER_CODES_META = [
  { code: 'SP', label: 'Surat Pengantar' },
  { code: 'KET', label: 'Surat Keterangan (Umum / Domisili / Kematian / Belum Menikah)' },
  { code: 'SE', label: 'Surat Edaran' },
  { code: 'UND', label: 'Surat Undangan Warga' },
  { code: 'KEP', label: 'Surat Keputusan Ketua RT' },
];

export function parseSequenceFromLetterNumber(letterNumber) {
  const raw = String(letterNumber || '').trim();
  if (!raw) return null;
  // Matches KODE-05/RT.003/... (e.g. KET-05/..., SP-12/..., KEP-01/...)
  const prefixMatch = raw.match(/^[A-Za-z]+-(\d+)(?:\/|$)/);
  if (prefixMatch) {
    const n = Number(prefixMatch[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  // Fallback for legacy format 05/KET/RT.003/...
  const legacyMatch = raw.match(/^(\d+)\/[A-Za-z]+/);
  if (legacyMatch) {
    const n = Number(legacyMatch[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

export function getNextSequenceForCode(
  existingLetters,
  code,
  year,
  numberOffsetsByYear = {}
) {
  const yearKey = String(year);
  const manualLast = Math.max(0, Number(numberOffsetsByYear?.[yearKey]?.[code] || 0));

  const sameBucket = (existingLetters || []).filter(
    (l) => l.letter_code === code && Number(l.letter_year) === Number(year)
  );
  const maxInAgenda =
    sameBucket.length === 0
      ? 0
      : Math.max(
          ...sameBucket.map((l) => {
            const parsed = parseSequenceFromLetterNumber(l.letter_number);
            return Math.max(Number(l.seq_number || 0), Number(parsed || 0));
          })
        );

  return Math.max(manualLast, maxInAgenda) + 1;
}

export function buildOfficialLetterNumber(code, seqNumber, dateStr) {
  const d = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const monthRoman = ROMAN_MONTHS[safeDate.getMonth()] || 'I';
  const year = safeDate.getFullYear();
  const padded = String(seqNumber || 1).padStart(2, '0');

  return `${code}-${padded}/RT.003/RW.06/${monthRoman}/${year}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDayDateIndonesian(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatDeathTimeDisplay(rawTime) {
  const t = String(rawTime || '').trim();
  if (!t) return '-';
  if (t === '-') return '-';
  const withPrefix = /^pukul\b/i.test(t) ? t : `Pukul ${t}`;
  return /\bwib\b/i.test(withPrefix) ? withPrefix : `${withPrefix} WIB`;
}

export function formatRt003FullAddress(rawAddress, includeRtRw = true) {
  const raw = String(rawAddress || '').trim();
  if (!raw) {
    return includeRtRw
      ? 'Cipondoh Permai, RT. 003 RW. 006, Kel. Cipondoh, Kec. Cipondoh, Kota Tangerang, Banten'
      : 'Cipondoh Permai, Kel. Cipondoh, Kec. Cipondoh, Kota Tangerang, Banten';
  }
  if (/kel\.\s*cipondoh/i.test(raw)) {
    return raw;
  }
  const cleanUnit = raw
    .replace(/^(perumahan\s+)?(taman\s+)?cipondoh\s+permai\s*,?\s*/i, '')
    .replace(/,\s*$/, '')
    .trim();
  if (includeRtRw) {
    return `Cipondoh Permai, ${cleanUnit} RT. 003 RW. 006, Kel. Cipondoh, Kec. Cipondoh, Kota Tangerang, Banten`;
  }
  return `Cipondoh Permai, ${cleanUnit}, Kel. Cipondoh, Kec. Cipondoh, Kota Tangerang, Banten`;
}

export function formatSuketRsLines(suketNumber, suketDate) {
  const num = String(suketNumber || '').trim();
  if (!num || num === '-') {
    return { line1: '-', line2: null };
  }
  if (suketDate) {
    return {
      line1: `${num.replace(/,\s*$/, '')},`,
      line2: `Tanggal ${formatDate(suketDate)}`,
    };
  }
  return { line1: num, line2: null };
}

function getLogoKotaTangerangUrl() {
  if (typeof window === 'undefined') return './logo-kota-tangerang.png';
  return new URL('./logo-kota-tangerang.png', window.location.href).href;
}

function getKopSuratHtml(rtProfile) {
  const logoUrl = getLogoKotaTangerangUrl();
  return `
    <div class="kop">
      <img src="${escapeHtml(logoUrl)}" alt="Logo Kota Tangerang" class="kop-logo" />
      <div class="kop-text">
        <div class="kop-title">RUKUN TETANGGA (RT) ${escapeHtml(rtProfile?.rt_number || '003')} RUKUN WARGA (RW) ${escapeHtml(rtProfile?.rw_number || '06')},</div>
        <div class="kop-title">${escapeHtml((rtProfile?.housing_name || 'PERUMAHAN TAMAN CIPONDOH PERMAI').toUpperCase())},</div>
        <div class="kop-title">KELURAHAN ${escapeHtml((rtProfile?.kelurahan || 'CIPONDOH').toUpperCase())}, KECAMATAN ${escapeHtml((rtProfile?.kecamatan || 'CIPONDOH').toUpperCase())}</div>
        <div class="kop-title">${escapeHtml((rtProfile?.kota || 'KOTA TANGERANG').toUpperCase())}, PROVINSI ${escapeHtml((rtProfile?.provinsi || 'BANTEN').toUpperCase())}</div>
        <div class="kop-spacer"></div>
        <div class="kop-meta">Sekretariat : ${escapeHtml(rtProfile?.secretariat_address || 'Jalan Gitar Blok E Nomor 11')}</div>
        <div class="kop-meta">Nomor Handphone : ${escapeHtml(rtProfile?.phone_ketua || '0812-8853-0574')} (Ketua RT), ${escapeHtml(rtProfile?.phone_sekretaris || '0822-19000-662')} (Sekretaris RT)</div>
      </div>
    </div>
    <div class="kop-line"></div>
  `;
}

function getRtRwSignatureHtml(dateFormatted, ketua) {
  return `
    <p class="sign-date">Tangerang, ${escapeHtml(dateFormatted)}</p>
    <table class="sign-table">
      <tr>
        <td>Mengetahui,<br/>Ketua RW. 06</td>
        <td>&nbsp;<br/>Ketua RT. 003</td>
      </tr>
      <tr>
        <td class="sign-space"></td>
        <td class="sign-space"></td>
      </tr>
      <tr>
        <td>............................................</td>
        <td>${escapeHtml(ketua)}</td>
      </tr>
    </table>
  `;
}

export function printOfficialLetterPdf({ letter, rtProfile, officials }) {
  const win = window.open('', '_blank', 'width=900,height=1050');
  if (!win) {
    throw new Error('Pop-up cetak diblokir browser. Izinkan pop-up lalu coba lagi.');
  }

  const ketua =
    officials?.find((o) => o.position.toLowerCase().includes('ketua'))?.full_name ||
    'Danial Rizqy Fadilah';
  const sekretaris =
    officials?.find((o) => o.position.toLowerCase().includes('sekretaris'))?.full_name ||
    'Ade Septian';

  const dateFormatted = formatDate(letter.letter_date || new Date().toISOString().slice(0, 10));
  const meta = letter.extra_meta || {};
  const tpl = letter.template_type || 'surat_pengantar';

  let bodyHtml = '';

  if (tpl === 'surat_pengantar' || tpl === 'surat_keterangan') {
    const isMaritalCert =
      tpl === 'surat_keterangan' &&
      (meta.cert_subtype === 'belum_menikah' ||
        Boolean(meta.marital_cert_variant) ||
        isBelumMenikahRequestType(letter.subject));

    const fullAddress = formatRt003FullAddress(letter.recipient_address, false);
    const slashBirthInfo = formatSlashBirthInfo(letter.recipient_birth_info);

    if (isMaritalCert) {
      const stmt = buildMaritalStatementParts(meta);
      const stmtHtml = stmt.needsSpouse
        ? `${escapeHtml(stmt.prefix)}<strong>${escapeHtml(stmt.boldStatus)}</strong>${escapeHtml(
            stmt.afterStatus
          )}<strong>${escapeHtml(stmt.boldSpouse || '-')}</strong>${escapeHtml(
            stmt.afterSpouse
          )}<strong>${escapeHtml(stmt.boldDate || '-')}</strong>${escapeHtml(stmt.suffix)}`
        : `${escapeHtml(stmt.prefix)}<strong>${escapeHtml(stmt.boldStatus)}</strong>${escapeHtml(
            stmt.suffix
          )}`;

      bodyHtml = `
        <div class="doc-head">
          <h2>SURAT KETERANGAN</h2>
          <p class="nomor">Nomor : ${escapeHtml(letter.letter_number || '-')}</p>
        </div>
        <p class="para">Yang bertanda tangan di bawah ini, Ketua RT. 003 RW. 06 Kelurahan Cipondoh, Kecamatan Cipondoh, Kota Tangerang, dengan ini menerangkan bahwa:</p>
        <table class="bio bio-death">
          <tr><td class="lbl">Nama</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_name || '-')}</td></tr>
          <tr><td class="lbl">Jenis Kelamin</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_gender || '-')}</td></tr>
          <tr><td class="lbl">Tempat/Tgl. Lahir</td><td class="sep">:</td><td>${escapeHtml(slashBirthInfo)}</td></tr>
          <tr><td class="lbl">Bangsa / Agama</td><td class="sep">:</td><td>Indonesia / ${escapeHtml(letter.recipient_religion || 'Islam')}</td></tr>
          <tr><td class="lbl">Pekerjaan</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_occupation || '-')}</td></tr>
          <tr><td class="lbl">No. KTP / Kartu Keluarga</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_nik || '-')}</td></tr>
          <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(fullAddress)}</td></tr>
        </table>
        <p class="para">${stmtHtml}</p>
        <p class="para">Surat Keterangan ini diberikan kepada yang bersangkutan untuk keperluan :</p>
        <p class="purpose-text">${escapeHtml(letter.content || '-').replace(/\n/g, '<br/>')}</p>
        <p class="para">Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya, dan agar pihak yang berwenang dapat memberikan bantuan administratif lebih lanjut.</p>
        ${getRtRwSignatureHtml(dateFormatted, ketua)}
      `;
    } else {
      const title =
        tpl === 'surat_keterangan'
          ? (letter.subject || 'SURAT KETERANGAN').toUpperCase()
          : 'SURAT PENGANTAR';

      bodyHtml = `
        <div class="doc-head">
          <h2>${escapeHtml(title)}</h2>
          <p class="nomor">Nomor : ${escapeHtml(letter.letter_number || '-')}</p>
        </div>
        <p class="para">Yang bertanda tangan di bawah ini, Ketua RT. 003 RW. 06 Kelurahan Cipondoh, Kecamatan Cipondoh, Kota Tangerang, dengan ini menerangkan bahwa:</p>
        <table class="bio bio-sp">
          <tr><td class="lbl">Nama</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_name || '-')}</td></tr>
          <tr><td class="lbl">Jenis Kelamin</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_gender || '-')}</td></tr>
          <tr><td class="lbl">Tempat/Tgl. Lahir</td><td class="sep">:</td><td>${escapeHtml(slashBirthInfo)}</td></tr>
          <tr><td class="lbl">Bangsa / Agama</td><td class="sep">:</td><td>Indonesia / ${escapeHtml(letter.recipient_religion || 'Islam')}</td></tr>
          <tr><td class="lbl">Pekerjaan</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_occupation || '-')}</td></tr>
          <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(fullAddress)}</td></tr>
          <tr><td class="lbl">No. KTP / Kartu Keluarga</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_nik || '-')}</td></tr>
        </table>
        <p class="para">${
          tpl === 'surat_pengantar'
            ? 'Adalah benar warga yang bertempat tinggal di wilayah kami. Surat Pengantar ini diberikan kepada yang bersangkutan untuk keperluan:'
            : 'Adalah benar warga yang bertempat tinggal di wilayah kami. Adapun keterangan yang diberikan adalah sebagai berikut:'
        }</p>
        <p class="purpose-text">${escapeHtml(letter.content || letter.subject || '-').replace(/\n/g, '<br/>')}</p>
        <p class="para">${
          tpl === 'surat_pengantar'
            ? 'Demikian surat pengantar ini kami buat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.'
            : 'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya, dan agar pihak yang berwenang dapat memberikan bantuan administratif lebih lanjut.'
        }</p>
        ${getRtRwSignatureHtml(dateFormatted, ketua)}
      `;
    }
  } else if (tpl === 'surat_kematian') {
    const deathAddress = formatRt003FullAddress(letter.recipient_address, true);
    const suket = formatSuketRsLines(meta.death_suket_number, meta.death_suket_date);
    const suketHtml = suket.line2
      ? `${escapeHtml(suket.line1)}<br/>${escapeHtml(suket.line2)}`
      : escapeHtml(suket.line1);

    bodyHtml = `
      <div class="doc-head">
        <h2>SURAT KETERANGAN KEMATIAN</h2>
        <p class="nomor">Nomor : ${escapeHtml(letter.letter_number || '-')}</p>
      </div>
      <p class="para">Yang bertanda tangan di bawah ini, Ketua RT. 003 RW. 06 Kelurahan Cipondoh, Kecamatan Cipondoh, Kota Tangerang, dengan ini menerangkan bahwa:</p>
      <div class="sec-heading"><span class="sec-num">I.</span><span>IDENTITAS JENAZAH</span></div>
      <table class="bio bio-death">
        <tr><td class="lbl">Nama Lengkap</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_name || '-')}</td></tr>
        <tr><td class="lbl">NIK</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_nik || '-')}</td></tr>
        <tr><td class="lbl">Jenis Kelamin</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_gender || '-')}</td></tr>
        <tr><td class="lbl">Tempat/Tgl. Lahir</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_birth_info || '-')}</td></tr>
        <tr><td class="lbl">Agama</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_religion || 'Islam')}</td></tr>
        <tr><td class="lbl">Pekerjaan</td><td class="sep">:</td><td>${escapeHtml(letter.recipient_occupation || '-')}</td></tr>
        <tr><td class="lbl">Alamat Terakhir</td><td class="sep">:</td><td>${escapeHtml(deathAddress)}</td></tr>
      </table>
      <div class="sec-heading"><span class="sec-num">II.</span><span>KETERANGAN MENINGGAL DUNIA</span></div>
      <p class="death-sub">Telah meninggal dunia pada:</p>
      <table class="bio bio-death">
        <tr><td class="lbl">Hari/Tanggal</td><td class="sep">:</td><td>${escapeHtml(meta.death_date ? formatDayDateIndonesian(meta.death_date) : '-')}</td></tr>
        <tr><td class="lbl">Waktu</td><td class="sep">:</td><td>${escapeHtml(formatDeathTimeDisplay(meta.death_time))}</td></tr>
        <tr><td class="lbl">Tempat Meninggal</td><td class="sep">:</td><td>${escapeHtml(meta.death_place || '-')}</td></tr>
        <tr><td class="lbl">SUKET Kematian Rumah Sakit</td><td class="sep">:</td><td>${suketHtml}</td></tr>
        <tr><td class="lbl">Penyebab</td><td class="sep">:</td><td>${escapeHtml(meta.death_cause || 'Sakit')}</td></tr>
      </table>
      <p class="para">Surat keterangan ini dibuat berdasarkan laporan dari pihak keluarga (ahli waris) dan untuk dipergunakan sebagaimana mestinya.</p>
      <p class="para">Demikian surat keterangan ini kami buat agar dapat digunakan dengan penuh tanggung jawab.</p>
      ${getRtRwSignatureHtml(dateFormatted, ketua)}
    `;
  } else if (tpl === 'surat_undangan') {
    bodyHtml = `
      <div class="und-meta">
        <table>
          <tr><td class="lbl">Nomor</td><td class="sep">:</td><td>${escapeHtml(letter.letter_number || '-')}</td><td class="right">Tangerang, ${escapeHtml(dateFormatted)}</td></tr>
          <tr><td class="lbl">Hal</td><td class="sep">:</td><td colspan="2"><strong>${escapeHtml(letter.subject || '-')}</strong></td></tr>
        </table>
      </div>
      <p class="para" style="margin-top:14px;">Yth. <strong>${escapeHtml(letter.recipient_name || 'Bapak/Ibu Warga RT. 003')}</strong><br/>di Tempat</p>
      <p class="para">Assalamu’alaikum Warahmatullahi Wabarakatuh,</p>
      <p class="para">${escapeHtml(letter.content || '').replace(/\n/g, '<br/>')}</p>
      <table class="bio bio-death">
        <tr><td class="lbl">Hari/Tanggal</td><td class="sep">:</td><td><strong>${escapeHtml(meta.event_date ? formatDayDateIndonesian(meta.event_date) : '-')}</strong></td></tr>
        <tr><td class="lbl">Waktu</td><td class="sep">:</td><td>${escapeHtml(meta.event_time || '-')}</td></tr>
        <tr><td class="lbl">Tempat</td><td class="sep">:</td><td>${escapeHtml(meta.event_place || '-')}</td></tr>
        ${meta.event_agenda ? `<tr><td class="lbl">Agenda</td><td class="sep">:</td><td>${escapeHtml(meta.event_agenda).replace(/\n/g, '<br/>')}</td></tr>` : ''}
      </table>
      <p class="para">Demikian undangan ini kami sampaikan. Atas perhatian, kehadiran, dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>
      <p class="para">Wassalamu’alaikum Warahmatullahi Wabarakatuh.</p>
      <p class="sign-date">Tangerang, ${escapeHtml(dateFormatted)}</p>
      <table class="sign-table">
        <tr><td></td><td>Ketua RT. 003</td></tr>
        <tr><td class="sign-space"></td><td class="sign-space"></td></tr>
        <tr><td></td><td>${escapeHtml(ketua)}</td></tr>
      </table>
    `;
  } else {
    const isSK = tpl === 'surat_keputusan';
    bodyHtml = `
      <div class="doc-head">
        <h2>${isSK ? 'KEPUTUSAN KETUA RT 003 RW 06' : 'SURAT EDARAN'}</h2>
        <p class="nomor">Nomor : ${escapeHtml(letter.letter_number || '-')}</p>
        <p class="tentang">TENTANG<br/><strong>${escapeHtml((letter.subject || '-').toUpperCase())}</strong></p>
      </div>
      ${!isSK ? `<p class="para">Yth. <strong>${escapeHtml(letter.recipient_name || 'Bapak/Ibu Warga RT 003')}</strong></p><p class="para">Assalamu’alaikum Warahmatullahi Wabarakatuh,</p>` : ''}
      <div class="para" style="white-space:pre-line;">${escapeHtml(letter.content || '')}</div>
      ${!isSK ? '<p class="para">Demikian surat edaran ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu sekalian, kami ucapkan terima kasih.<br/>Wassalamu’alaikum Warahmatullahi Wabarakatuh.</p>' : ''}
      <p class="sign-date">Tangerang, ${escapeHtml(dateFormatted)}</p>
      <table class="sign-table">
        <tr>
          <td>Sekretaris RT. 003</td>
          <td>Ketua RT. 003</td>
        </tr>
        <tr>
          <td class="sign-space"></td>
          <td class="sign-space"></td>
        </tr>
        <tr>
          <td>${escapeHtml(sekretaris)}</td>
          <td>${escapeHtml(ketua)}</td>
        </tr>
      </table>
      <div class="tembusan"><strong>Tembusan:</strong><br/>Ketua RW 06 – Kelurahan Cipondoh, Kota Tangerang</div>
    `;
  }

  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(letter.letter_number || 'Surat Resmi RT 003')}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@400;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 18mm 20mm 20mm 25mm; }
    body {
      font-family: 'Arial Nova Cond', 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif;
      color: #000000;
      font-size: 11pt;
      line-height: 1.32;
      margin: 20px auto;
      max-width: 700px;
    }
    .kop {
      position: relative;
      min-height: 98px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .kop-logo {
      position: absolute;
      left: 6px;
      top: 0;
      width: 92px;
      height: 92px;
      object-fit: contain;
    }
    .kop-text {
      text-align: center;
      width: 100%;
    }
    .kop-title {
      font-size: 11pt;
      font-weight: 700;
      line-height: 1.2;
    }
    .kop-spacer {
      height: 10px;
    }
    .kop-meta {
      font-size: 10pt;
      font-weight: 400;
      line-height: 1.22;
    }
    .kop-line {
      height: 2px;
      background-color: #a0a0a0;
      margin: 8px 0 18px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .doc-head {
      text-align: center;
      margin-bottom: 16px;
    }
    .doc-head h2 {
      margin: 0;
      font-size: 11pt;
      font-weight: 700;
      text-decoration: none;
      line-height: 1.25;
    }
    .doc-head .nomor {
      margin: 0;
      font-size: 11pt;
      font-weight: 700;
      line-height: 1.25;
    }
    .doc-head .tentang {
      margin: 10px 0 0;
      font-size: 11pt;
    }
    .para {
      text-align: justify;
      margin: 11px 0;
    }
    .sec-heading {
      display: flex;
      align-items: baseline;
      font-weight: 700;
      margin: 13px 0 7px 14px;
    }
    .sec-heading .sec-num {
      display: inline-block;
      width: 24px;
      flex-shrink: 0;
    }
    .death-sub {
      margin: 4px 0 6px 38px;
    }
    table.bio {
      border-collapse: collapse;
      margin: 6px 0 12px;
    }
    table.bio-death {
      margin-left: 38px;
      width: calc(100% - 38px);
    }
    table.bio-sp {
      margin-left: 10px;
      width: calc(100% - 10px);
    }
    table.bio td {
      padding: 1.5px 2px;
      vertical-align: top;
      text-align: justify;
    }
    table.bio-death td.lbl {
      width: 190px;
      text-align: left;
    }
    table.bio-sp td.lbl {
      width: 170px;
      text-align: left;
    }
    table.bio td.sep {
      width: 14px;
      text-align: center;
    }
    .purpose-text {
      text-align: center;
      font-weight: 700;
      margin: 14px 0;
    }
    .und-meta table { width: 100%; border-collapse: collapse; }
    .und-meta td { padding: 2px 4px; vertical-align: top; }
    .und-meta td.lbl { width: 70px; }
    .und-meta td.sep { width: 12px; }
    .und-meta td.right { text-align: right; white-space: nowrap; }
    .sign-date {
      text-align: right;
      margin: 18px 0 2px;
    }
    table.sign-table {
      width: 100%;
      border-collapse: collapse;
      page-break-inside: avoid;
    }
    table.sign-table td {
      width: 50%;
      text-align: center;
      vertical-align: top;
      padding: 0;
    }
    table.sign-table td.sign-space {
      height: 76px;
    }
    .tembusan { margin-top: 22px; font-size: 10pt; }
    .noprint { text-align: right; margin-bottom: 12px; font-family: Arial, sans-serif; }
    .noprint button { background: #047857; color: #fff; border: none; padding: 9px 18px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 12px; }
    @media print {
      body { margin: 0; max-width: none; }
      .noprint { display: none; }
    }
  </style>
</head>
<body>
  <div class="noprint">
    <button onclick="window.print()">Cetak / Simpan sebagai PDF</button>
  </div>
  ${getKopSuratHtml(rtProfile)}
  ${bodyHtml}
</body>
</html>`);
  win.document.close();
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAgendaLettersCsv(letters) {
  const header = [
    'Nomor Surat',
    'Tanggal',
    'Kode',
    'Jenis Surat',
    'Perihal / Keperluan',
    'Nama Penerima / Pemohon',
    'Alamat',
  ];
  const rows = (letters || []).map((l) => [
    l.letter_number,
    l.letter_date,
    l.letter_code,
    LETTER_TEMPLATE_META[l.template_type]?.label || l.template_type,
    l.subject,
    l.recipient_name || '-',
    l.recipient_address || '-',
  ]);
  const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Buku-Agenda-Surat-RT003-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportPerformanceReportCsv(reports, periodMonth) {
  const header = ['No', 'Hari/Tanggal', 'Uraian Kegiatan (Masalah dan Solusi)', 'Lokasi/Alamat', 'Keterangan'];
  const rows = (reports || []).map((r, i) => [
    i + 1,
    formatDayDateIndonesian(r.activity_date),
    r.description,
    r.location,
    r.notes || '-',
  ]);
  const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan-Kinerja-RT003-${periodMonth}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printPerformanceReportPdf({ reports, periodMonth, rtProfile, officials }) {
  const win = window.open('', '_blank', 'width=960,height=780');
  if (!win) {
    throw new Error('Pop-up cetak diblokir browser. Izinkan pop-up lalu coba lagi.');
  }

  const ketua =
    officials?.find((o) => o.position.toLowerCase().includes('ketua'))?.full_name ||
    'Danial Rizqy Fadilah';
  const periodUpper = formatPeriodMonth(periodMonth).toUpperCase();
  const today = formatDate(new Date().toISOString().slice(0, 10));

  const rowsHtml =
    (reports || []).length === 0
      ? '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:18px;">Belum ada kegiatan tercatat pada bulan ini.</td></tr>'
      : reports
          .map(
            (r, i) => `
          <tr>
            <td style="text-align:center;width:36px;">${i + 1}.</td>
            <td style="width:165px;">${escapeHtml(formatDayDateIndonesian(r.activity_date))}</td>
            <td>${escapeHtml(r.description).replace(/\n/g, '<br/>')}</td>
            <td style="width:190px;">${escapeHtml(r.location)}</td>
            <td style="width:140px;">${escapeHtml(r.notes || '-')}</td>
          </tr>`
          )
          .join('');

  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Kinerja Pengurus RT 003 — ${escapeHtml(periodUpper)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 11px; line-height: 1.45; margin: 20px; }
    .head { text-align: center; margin-bottom: 16px; }
    .head h1 { margin: 0; font-size: 14px; }
    .head p { margin: 2px 0; font-size: 12px; font-weight: bold; }
    .meta { margin-bottom: 12px; font-size: 11px; }
    .meta td { padding: 1.5px 4px; }
    table.grid { width: 100%; border-collapse: collapse; margin-top: 8px; }
    table.grid th, table.grid td { border: 1px solid #334155; padding: 7px 8px; vertical-align: top; text-align: left; }
    table.grid th { background: #ecfdf5; text-align: center; font-size: 10.5px; }
    .sign { display: flex; justify-content: flex-end; margin-top: 32px; page-break-inside: avoid; }
    .sign-box { width: 230px; text-align: center; }
    .sign-name { margin-top: 60px; font-weight: bold; text-decoration: underline; }
    .noprint { text-align: right; margin-bottom: 10px; }
    .noprint button { background: #047857; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; }
    @media print { .noprint { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="noprint">
    <button onclick="window.print()">Cetak / Simpan PDF</button>
  </div>
  <div class="head">
    <h1>LAPORAN KINERJA PENGURUS RT RW</h1>
    <p>KECAMATAN ${escapeHtml((rtProfile?.kecamatan || 'CIPONDOH').toUpperCase())} ${escapeHtml((rtProfile?.kota || 'KOTA TANGERANG').toUpperCase())}</p>
    <p>BULAN ${escapeHtml(periodUpper)}</p>
  </div>
  <table class="meta">
    <tr><td style="width:110px;"><strong>RT / RW</strong></td><td>: ${escapeHtml(rtProfile?.rt_number || '003')} / ${escapeHtml(rtProfile?.rw_number || '06')}</td></tr>
    <tr><td><strong>KELURAHAN</strong></td><td>: ${escapeHtml((rtProfile?.kelurahan || 'CIPONDOH').toUpperCase())}</td></tr>
    <tr><td><strong>KECAMATAN</strong></td><td>: ${escapeHtml((rtProfile?.kecamatan || 'CIPONDOH').toUpperCase())}</td></tr>
    <tr><td><strong>KOTA</strong></td><td>: ${escapeHtml((rtProfile?.kota || 'TANGERANG').toUpperCase())}</td></tr>
  </table>
  <table class="grid">
    <thead>
      <tr>
        <th>NO</th>
        <th>HARI / TANGGAL</th>
        <th>URAIAN KEGIATAN<br/>(MASALAH DAN SOLUSI)</th>
        <th>LOKASI / ALAMAT</th>
        <th>KETERANGAN</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="sign">
    <div class="sign-box">
      <p>Cipondoh, ${escapeHtml(today)}<br/><strong>Ketua RT. ${escapeHtml(rtProfile?.rt_number || '003')}</strong></p>
      <div class="sign-name">${escapeHtml(ketua)}</div>
    </div>
  </div>
</body>
</html>`);
  win.document.close();
}

// =====================================================================
// PRIVATE SUPPORTING DOCUMENT HELPERS FOR LETTER REQUESTS
// (Bucket: letter-attachments, with automatic mobile camera compression)
// =====================================================================

const LETTER_ATTACHMENT_BUCKET = 'letter-attachments';
const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB post-compression / PDF

export function getLetterAttachmentGuide(letterType) {
  const s = String(letterType || '').toLowerCase();
  if (s.includes('kematian')) {
    return {
      recommendedDocs: 'Foto/PDF Surat Keterangan Kematian dari RS/Dokter/Puskesmas & KTP Almarhum',
      note: 'Membantu Sekretaris memverifikasi hari, jam, dan tempat wafat secara akurat.',
    };
  }
  if (s.includes('belum menikah') || s.includes('janda') || s.includes('duda')) {
    return {
      recommendedDocs: 'Foto KTP Pemohon (+ Akta Cerai / Akta Kematian Pasangan bagi Janda/Duda)',
      note: 'Pastikan NIK dan status perkawinan terlihat jelas.',
    };
  }
  if (s.includes('domisili')) {
    return {
      recommendedDocs: 'Foto KTP Pemohon (+ bukti sewa/keterangan pemilik bagi warga kontrak baru)',
      note: 'Digunakan untuk pencocokan alamat hunian di wilayah RT 003.',
    };
  }
  if (s.includes('renovasi') || s.includes('pembangunan')) {
    return {
      recommendedDocs: 'Foto KTP Penanggung Jawab / Sketsa singkat rencana pekerjaan',
      note: 'Sesuai tata tertib ketertiban & kebersihan lingkungan RT 003.',
    };
  }
  if (s.includes('acara') || s.includes('jalan') || s.includes('fasos')) {
    return {
      recommendedDocs: 'Foto KTP Penanggung Jawab Acara / Denah titik kegiatan',
      note: 'Memudahkan koordinasi keamanan & ketertiban warga sekitar.',
    };
  }
  if (s.includes('pindah')) {
    return {
      recommendedDocs: 'Foto KTP & KK anggota keluarga yang mengajukan pindah',
      note: 'Untuk pemutakhiran Buku Induk & laporan mutasi penduduk RT 003.',
    };
  }
  return {
    recommendedDocs: 'Foto KTP Pemohon (atau Surat Kehilangan Kepolisian bila KTP hilang)',
    note: 'Mempercepat verifikasi NIK dan biodata sebelum diparaf Sekretaris RT.',
  };
}

export async function compressImageForAttachment(file) {
  if (!file) throw new Error('Berkas tidak ditemukan.');
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowedMimes.includes(file.type)) {
    throw new Error('Format berkas harus berupa Foto (JPG/PNG/WebP) atau PDF.');
  }

  // Keep PDF as-is (validate max 2 MB)
  if (file.type === 'application/pdf') {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      throw new Error('Ukuran berkas PDF maksimal 2 MB.');
    }
    return file;
  }

  // If image is already small (< 380 KB), skip canvas re-encoding
  if (file.size <= 380 * 1024) {
    return file;
  }

  // Compress large mobile camera photos down to crisp <= 1600px JPEG (~250-450 KB)
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar untuk kompresi.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1600;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'lampiran';
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });

    if (compressedFile.size > MAX_ATTACHMENT_BYTES) {
      throw new Error('Ukuran foto setelah kompresi masih di atas 2 MB. Pilih foto lain.');
    }
    return compressedFile;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadLetterAttachment(file, userId) {
  if (!userId) throw new Error('Sesi login tidak ditemukan.');
  const processed = await compressImageForAttachment(file);
  const cleanName = processed.name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
  const storagePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${cleanName}`;

  const { error } = await supabase.storage
    .from(LETTER_ATTACHMENT_BUCKET)
    .upload(storagePath, processed, {
      cacheControl: '3600',
      upsert: true,
      contentType: processed.type,
    });
  if (error) throw error;

  return {
    path: storagePath,
    label: file.name,
    mime: processed.type,
    size: processed.size,
    uploaded_at: new Date().toISOString(),
  };
}

export async function openLetterAttachment(path) {
  if (!path) throw new Error('Path lampiran kosong.');
  const { data, error } = await supabase.storage
    .from(LETTER_ATTACHMENT_BUCKET)
    .createSignedUrl(path, 600);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Gagal membuat tautan aman lampiran.');
  window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
}

export async function deleteLetterAttachments(attachments = []) {
  const paths = (attachments || []).map((a) => a?.path).filter(Boolean);
  if (paths.length === 0) return;
  await supabase.storage.from(LETTER_ATTACHMENT_BUCKET).remove(paths);
}

// =====================================================================
// PRIVATE SUPPORTING DOCUMENT HELPERS FOR RESIDENT REPORTS
// (Bucket: report-attachments, Path: <user_id>/<report_type>/<file>)
// =====================================================================

const REPORT_ATTACHMENT_BUCKET = 'report-attachments';

export const REPORT_CATEGORY_CONFIG = {
  tamu_menginap: {
    key: 'tamu_menginap',
    shortLabel: 'Tamu Menginap',
    subHint: '> 1×24 Jam',
    artRef: 'ART Pasal 2',
    showDateRange: true,
    startLabel: 'Tanggal Tiba',
    endLabel: 'Perkiraan Pulang',
    subjectPlaceholder: 'Contoh: Tamu keluarga (orang tua) menginap 3 hari',
    detailsPlaceholder:
      'Tuliskan nama lengkap tamu, hubungan keluarga/kerabat, jumlah orang, dan asal daerah...',
    requiredAttachment: true,
    recommendedDocs: 'Foto KTP / Kartu Identitas Tamu yang menginap',
    privacyNote: 'Privat • Hanya diakses Anda, Ketua RT & Sekretaris RT',
  },
  warga_baru: {
    key: 'warga_baru',
    shortLabel: 'Warga Baru',
    subHint: 'Wajib Lapor 2×24 Jam',
    artRef: 'ART Pasal 1',
    showDateRange: true,
    startLabel: 'Tgl. Mulai Menempati',
    endLabel: 'Akhir Sewa (Jika Kontrak)',
    subjectPlaceholder: 'Contoh: Lapor Warga Baru / Penghuni Kontrak Blok F/08',
    detailsPlaceholder:
      'Tuliskan nama Kepala Keluarga, status hunian (Pemilik/Pengontrak), jumlah penghuni, dan nomor HP aktif...',
    requiredAttachment: true,
    recommendedDocs: 'Foto KK & KTP (+ bukti perjanjian sewa bila mengontrak)',
    privacyNote: 'Privat • Hanya diakses Anda, Ketua RT & Sekretaris RT',
  },
  pekerja_art: {
    key: 'pekerja_art',
    shortLabel: 'ART / Tukang',
    subHint: 'Menginap / Renovasi',
    artRef: 'ART Pasal 2',
    showDateRange: true,
    startLabel: 'Tanggal Mulai',
    endLabel: 'Perkiraan Selesai',
    subjectPlaceholder: 'Contoh: ART menginap baru / 2 Tukang renovasi atap',
    detailsPlaceholder:
      'Tuliskan nama pekerja/ART/kepala tukang, jumlah pekerja, jenis pekerjaan, dan jam kerja...',
    requiredAttachment: true,
    recommendedDocs: 'Foto KTP ART / Pekerja / Kepala Tukang',
    privacyNote: 'Privat • Hanya diakses Anda, Ketua RT & Sekretaris RT',
  },
  warga_pindah: {
    key: 'warga_pindah',
    shortLabel: 'Rencana Pindah',
    subHint: 'Mutasi Keluar',
    artRef: 'ART Pasal 1',
    showDateRange: true,
    startLabel: 'Rencana Tgl. Pindah',
    endLabel: 'Selesai Serah Terima (Ops.)',
    subjectPlaceholder: 'Contoh: Rencana pindah domisili keluarga Blok E/05',
    detailsPlaceholder:
      'Tuliskan siapa saja anggota keluarga yang pindah, tujuan alamat baru (kota), dan status rumah selanjutnya (kosong/disewakan/dijual)...',
    requiredAttachment: false,
    recommendedDocs: 'Foto KK / Surat Pindah (opsional untuk rekap mutasi penduduk)',
    privacyNote: 'Privat • Hanya diakses Anda, Ketua RT & Sekretaris RT',
  },
  pengaduan: {
    key: 'pengaduan',
    shortLabel: 'Pengaduan',
    subHint: 'Fasilitas / Keamanan',
    artRef: 'Layanan Warga',
    showDateRange: false,
    startLabel: 'Tanggal Kejadian',
    endLabel: '',
    subjectPlaceholder: 'Contoh: Lampu PJU depan Blok F/10 mati / Got tersumbat',
    detailsPlaceholder:
      'Jelaskan titik lokasi yang tepat, kronologi atau kondisi saat ini, dan tingkat urgensinya...',
    requiredAttachment: false,
    recommendedDocs: 'Foto kondisi di lokasi (mempercepat penanganan pengurus)',
    privacyNote: 'Ditinjau Pengurus RT & Seksi Kegiatan terkait',
  },
  aspirasi: {
    key: 'aspirasi',
    shortLabel: 'Aspirasi / Usulan',
    subHint: 'Saran & Program RT',
    artRef: 'Partisipasi Warga',
    showDateRange: false,
    startLabel: '',
    endLabel: '',
    subjectPlaceholder: 'Contoh: Usulan kerja bakti pembersihan selokan / lomba 17-an',
    detailsPlaceholder:
      'Sampaikan ide, usulan program, atau saran perbaikan lingkungan RT 003 / RW 06...',
    requiredAttachment: false,
    recommendedDocs: 'Foto ilustrasi / dokumen usulan singkat (opsional)',
    privacyNote: 'Ditinjau Pengurus RT & Seksi Kegiatan terkait',
  },
};

export async function uploadReportAttachment(file, userId, reportType) {
  if (!userId) throw new Error('Sesi login tidak ditemukan.');
  const safeType = REPORT_CATEGORY_CONFIG[reportType]?.key || 'pengaduan';
  const processed = await compressImageForAttachment(file);
  const cleanName = processed.name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
  const storagePath = `${userId}/${safeType}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}-${cleanName}`;

  const { error } = await supabase.storage
    .from(REPORT_ATTACHMENT_BUCKET)
    .upload(storagePath, processed, {
      cacheControl: '3600',
      upsert: true,
      contentType: processed.type,
    });
  if (error) throw error;

  return {
    path: storagePath,
    label: file.name,
    mime: processed.type,
    size: processed.size,
    uploaded_at: new Date().toISOString(),
  };
}

export async function openReportAttachment(path) {
  if (!path) throw new Error('Path lampiran kosong.');
  const { data, error } = await supabase.storage
    .from(REPORT_ATTACHMENT_BUCKET)
    .createSignedUrl(path, 600);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Gagal membuat tautan aman lampiran.');
  window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
}

export async function deleteReportAttachments(attachments = []) {
  const paths = (attachments || []).map((a) => a?.path).filter(Boolean);
  if (paths.length === 0) return;
  await supabase.storage.from(REPORT_ATTACHMENT_BUCKET).remove(paths);
}
