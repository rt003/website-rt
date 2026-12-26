import { supabase } from '../lib/supabase';
import { formatDate, formatPeriodMonth, formatRupiah } from './format';

export const INCOME_CATEGORIES = [
  'Iuran Warga',
  'Insentif RT Triwulanan',
  'Iuran THR',
  'Pemasukan Lainnya',
];

export const EXPENSE_CATEGORIES = [
  'Dana Kegiatan Acara Pertemuan Warga',
  'Iuran ke RW',
  'Iuran Duka ke RW',
  'Insentif Petugas Kebersihan',
  'Insentif Kopi dan Gula ke Petugas Keamanan',
  'Iuran THR ke RW',
  'THR untuk Petugas Kebersihan',
  'Pembelian Sarana dan Prasarana',
  'Pemeliharaan Sarana dan Prasarana',
  'Uang Duka ke Warga',
  'Dana Sosial',
  'Pengeluaran Lainnya',
];

export const ACCOUNT_META = {
  kas_tunai: {
    label: 'Kas Tunai',
    shortLabel: 'Kas Tunai',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  rekening_bank: {
    label: 'Rekening Bank / QRIS',
    shortLabel: 'Bank / QRIS',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
  },
};

export function getCategoriesForType(type) {
  return type === 'pengeluaran' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
}

export function getAccountMeta(accountType) {
  return ACCOUNT_META[accountType] || ACCOUNT_META.rekening_bank;
}

/**
 * Computes running balances chronologically across ALL ledger rows
 * (both combined balance and per-account balance), then returns rows newest-first.
 */
export function computeLedgerWithRunningBalance(rows) {
  const chronological = [...(rows || [])].sort((a, b) => {
    if (a.transaction_date !== b.transaction_date) {
      return a.transaction_date < b.transaction_date ? -1 : 1;
    }
    return (a.created_at || '') < (b.created_at || '') ? -1 : 1;
  });

  let totalBalance = 0;
  let tunaiBalance = 0;
  let bankBalance = 0;
  let totalIncome = 0;
  let totalExpense = 0;
  let tunaiIncome = 0;
  let tunaiExpense = 0;
  let bankIncome = 0;
  let bankExpense = 0;

  const enriched = chronological.map((row) => {
    const amount = Number(row.amount || 0);
    const isIncome = row.type === 'pemasukan';
    const signed = isIncome ? amount : -amount;
    const acc = row.account_type === 'kas_tunai' ? 'kas_tunai' : 'rekening_bank';

    totalBalance += signed;
    if (isIncome) totalIncome += amount;
    else totalExpense += amount;

    if (acc === 'kas_tunai') {
      tunaiBalance += signed;
      if (isIncome) tunaiIncome += amount;
      else tunaiExpense += amount;
    } else {
      bankBalance += signed;
      if (isIncome) bankIncome += amount;
      else bankExpense += amount;
    }

    return {
      ...row,
      account_type: acc,
      runningBalance: totalBalance,
      accountRunningBalance: acc === 'kas_tunai' ? tunaiBalance : bankBalance,
    };
  });

  return {
    rowsDesc: enriched.reverse(),
    summary: {
      income: totalIncome,
      expense: totalExpense,
      balance: totalBalance,
      tunaiIncome,
      tunaiExpense,
      tunaiBalance,
      bankIncome,
      bankExpense,
      bankBalance,
    },
  };
}

/**
 * Computes category breakdowns for a given filtered subset of rows.
 */
export function computeCategoryBreakdown(rows) {
  const incomeMap = new Map(INCOME_CATEGORIES.map((c) => [c, { category: c, total: 0, count: 0 }]));
  const expenseMap = new Map(
    EXPENSE_CATEGORIES.map((c) => [c, { category: c, total: 0, count: 0 }])
  );

  let periodIncome = 0;
  let periodExpense = 0;

  for (const row of rows || []) {
    const amount = Number(row.amount || 0);
    if (row.type === 'pemasukan') {
      periodIncome += amount;
      const key = incomeMap.has(row.category) ? row.category : 'Pemasukan Lainnya';
      const entry = incomeMap.get(key);
      entry.total += amount;
      entry.count += 1;
    } else {
      periodExpense += amount;
      const key = expenseMap.has(row.category) ? row.category : 'Pengeluaran Lainnya';
      const entry = expenseMap.get(key);
      entry.total += amount;
      entry.count += 1;
    }
  }

  return {
    incomeBreakdown: Array.from(incomeMap.values()),
    expenseBreakdown: Array.from(expenseMap.values()),
    periodIncome,
    periodExpense,
    periodNet: periodIncome - periodExpense,
  };
}

export async function uploadCashReceipt(file, transactionDate) {
  if (!file) return null;
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file bukti nota maksimal 5 MB.');
  }
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(file.type)) {
    throw new Error('Format bukti nota harus JPG, PNG, WEBP, atau PDF.');
  }

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const period = (transactionDate || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${period}/${safeName}`;

  const { error } = await supabase.storage.from('cash-receipts').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  });

  if (error) throw error;
  return path;
}

export async function openCashReceipt(receiptPath) {
  if (!receiptPath) return;
  const { data, error } = await supabase.storage
    .from('cash-receipts')
    .createSignedUrl(receiptPath, 300);
  if (error) throw error;
  if (data?.signedUrl) {
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCashLedgerToCsv({
  rows,
  overallSummary,
  periodFilter,
  accountFilter,
}) {
  const periodLabel =
    periodFilter === 'all' ? 'Semua-Periode' : periodFilter;
  const useAccountBalance = accountFilter !== 'all';

  const header = [
    'Tanggal',
    'Periode',
    'Sumber Dana',
    'Jenis',
    'Kategori',
    'Uraian Transaksi',
    'Pemasukan (Rp)',
    'Pengeluaran (Rp)',
    useAccountBalance ? 'Saldo Berjalan Akun (Rp)' : 'Saldo Berjalan Total (Rp)',
  ];

  // Export chronologically (oldest first) for standard accounting ledger readability
  const sortedAsc = [...rows].reverse();
  const dataLines = sortedAsc.map((r) => [
    r.transaction_date,
    r.period_month,
    getAccountMeta(r.account_type).label,
    r.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
    r.category,
    r.description,
    r.type === 'pemasukan' ? r.amount : 0,
    r.type === 'pengeluaran' ? r.amount : 0,
    useAccountBalance ? r.accountRunningBalance : r.runningBalance,
  ]);

  const breakdown = computeCategoryBreakdown(rows);

  const summaryLines = [
    [],
    ['RINGKASAN LAPORAN KAS RT 003 / RW 06'],
    ['Periode', periodFilter === 'all' ? 'Semua Periode' : formatPeriodMonth(periodFilter)],
    [
      'Filter Sumber Dana',
      accountFilter === 'all' ? 'Semua Akun' : getAccountMeta(accountFilter).label,
    ],
    ['Total Pemasukan (Filter)', breakdown.periodIncome],
    ['Total Pengeluaran (Filter)', breakdown.periodExpense],
    ['Surplus / Defisit (Filter)', breakdown.periodNet],
    [],
    ['POSISI SALDO AKHIR KESELURUHAN'],
    ['Saldo Kas Tunai', overallSummary.tunaiBalance],
    ['Saldo Rekening Bank / QRIS', overallSummary.bankBalance],
    ['Total Saldo Kas RT 003', overallSummary.balance],
  ];

  const allLines = [header, ...dataLines, ...summaryLines]
    .map((cols) => cols.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + allLines], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan-Kas-RT003-${periodLabel}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printCashReport({
  rows,
  overallSummary,
  periodFilter,
  accountFilter,
  rtProfile,
  officials,
}) {
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) {
    throw new Error(
      'Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.'
    );
  }

  const periodText =
    periodFilter === 'all' ? 'Semua Periode' : formatPeriodMonth(periodFilter);
  const accountText =
    accountFilter === 'all' ? 'Kas Tunai & Rekening Bank/QRIS' : getAccountMeta(accountFilter).label;
  const useAccountBalance = accountFilter !== 'all';

  const breakdown = computeCategoryBreakdown(rows);
  const sortedAsc = [...rows].reverse();

  const ketua =
    officials?.find((o) => o.position.toLowerCase().includes('ketua'))?.full_name ||
    'Danial Rizqy Fadilah';
  const bendahara =
    officials?.find((o) => o.position.toLowerCase().includes('bendahara'))?.full_name ||
    'Ayu Handayani';

  const txRowsHtml =
    sortedAsc.length === 0
      ? '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:16px;">Tidak ada transaksi pada periode ini.</td></tr>'
      : sortedAsc
          .map(
            (r) => `
          <tr>
            <td>${escapeHtml(formatDate(r.transaction_date))}</td>
            <td>${escapeHtml(getAccountMeta(r.account_type).shortLabel)}</td>
            <td>${escapeHtml(r.category)}</td>
            <td>${escapeHtml(r.description)}</td>
            <td class="num inc">${r.type === 'pemasukan' ? escapeHtml(formatRupiah(r.amount)) : '-'}</td>
            <td class="num exp">${r.type === 'pengeluaran' ? escapeHtml(formatRupiah(r.amount)) : '-'}</td>
            <td class="num bal">${escapeHtml(
              formatRupiah(useAccountBalance ? r.accountRunningBalance : r.runningBalance)
            )}</td>
          </tr>`
          )
          .join('');

  const incomeRecapHtml = breakdown.incomeBreakdown
    .map(
      (i) => `
      <tr>
        <td>${escapeHtml(i.category)}</td>
        <td class="num">${i.count}x</td>
        <td class="num inc">${escapeHtml(formatRupiah(i.total))}</td>
      </tr>`
    )
    .join('');

  const expenseRecapHtml = breakdown.expenseBreakdown
    .map(
      (e) => `
      <tr>
        <td>${escapeHtml(e.category)}</td>
        <td class="num">${e.count}x</td>
        <td class="num exp">${escapeHtml(formatRupiah(e.total))}</td>
      </tr>`
    )
    .join('');

  const today = formatDate(new Date().toISOString());

  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Kas RT 003 / RW 06 — ${escapeHtml(periodText)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 24px; font-size: 11px; line-height: 1.4; }
    .kop { text-align: center; border-bottom: 3px double #065f46; padding-bottom: 10px; margin-bottom: 16px; }
    .kop h1 { margin: 0; font-size: 15px; color: #064e3b; letter-spacing: 0.3px; }
    .kop p { margin: 2px 0; font-size: 11px; color: #334155; }
    .title { text-align: center; margin-bottom: 14px; }
    .title h2 { margin: 0; font-size: 13px; text-transform: uppercase; }
    .title p { margin: 2px 0; color: #475569; }
    .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
    .card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
    .card .lbl { font-size: 10px; color: #475569; text-transform: uppercase; font-weight: bold; }
    .card .val { font-size: 14px; font-weight: bold; margin-top: 3px; color: #065f46; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
    h3 { font-size: 11px; margin: 0 0 6px; text-transform: uppercase; color: #065f46; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: top; }
    th { background: #ecfdf5; color: #064e3b; font-size: 10px; text-transform: uppercase; }
    .num { text-align: right; white-space: nowrap; }
    .inc { color: #047857; font-weight: bold; }
    .exp { color: #be123c; font-weight: bold; }
    .bal { font-weight: bold; color: #0f172a; }
    .sign { display: grid; grid-template-columns: 1fr 1fr; margin-top: 28px; text-align: center; page-break-inside: avoid; }
    .sign .name { margin-top: 56px; font-weight: bold; text-decoration: underline; }
    @media print {
      body { margin: 12px; }
      button.noprint { display: none; }
    }
  </style>
</head>
<body>
  <div class="noprint" style="text-align:right;margin-bottom:10px;">
    <button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:8px 16px;border-radius:6px;font-weight:bold;cursor:pointer;">Cetak / Simpan sebagai PDF</button>
  </div>
  <div class="kop">
    <h1>RUKUN TETANGGA ${escapeHtml(rtProfile?.rt_number || '003')} / RUKUN WARGA ${escapeHtml(rtProfile?.rw_number || '06')}</h1>
    <p><strong>${escapeHtml(rtProfile?.housing_name || 'Perumahan Taman Cipondoh Permai')}</strong></p>
    <p>Kelurahan ${escapeHtml(rtProfile?.kelurahan || 'Cipondoh')}, Kecamatan ${escapeHtml(rtProfile?.kecamatan || 'Cipondoh')}, ${escapeHtml(rtProfile?.kota || 'Kota Tangerang')}, ${escapeHtml(rtProfile?.provinsi || 'Banten')}</p>
    <p>Sekretariat: ${escapeHtml(rtProfile?.secretariat_address || 'Jalan Gitar Blok E Nomor 11')}</p>
  </div>

  <div class="title">
    <h2>Laporan Buku Kas RT ${escapeHtml(rtProfile?.rt_number || '003')} / RW ${escapeHtml(rtProfile?.rw_number || '06')}</h2>
    <p>Periode: <strong>${escapeHtml(periodText)}</strong> &nbsp;|&nbsp; Sumber Dana: <strong>${escapeHtml(accountText)}</strong></p>
  </div>

  <div class="cards">
    <div class="card">
      <div class="lbl">Saldo Kas Tunai (Keseluruhan)</div>
      <div class="val">${escapeHtml(formatRupiah(overallSummary.tunaiBalance))}</div>
    </div>
    <div class="card">
      <div class="lbl">Saldo Rekening Bank / QRIS</div>
      <div class="val">${escapeHtml(formatRupiah(overallSummary.bankBalance))}</div>
    </div>
    <div class="card" style="background:#ecfdf5;border-color:#6ee7b7;">
      <div class="lbl">Total Saldo Kas RT</div>
      <div class="val">${escapeHtml(formatRupiah(overallSummary.balance))}</div>
    </div>
  </div>

  <div class="grid2">
    <div>
      <h3>Rekap Pemasukan (${escapeHtml(periodText)})</h3>
      <table>
        <thead><tr><th>Kategori Pemasukan</th><th class="num">Jml</th><th class="num">Total</th></tr></thead>
        <tbody>
          ${incomeRecapHtml}
          <tr style="background:#f0fdf4;"><td colspan="2"><strong>Total Pemasukan</strong></td><td class="num inc">${escapeHtml(formatRupiah(breakdown.periodIncome))}</td></tr>
        </tbody>
      </table>
    </div>
    <div>
      <h3>Rekap Pengeluaran (${escapeHtml(periodText)})</h3>
      <table>
        <thead><tr><th>Kategori Pengeluaran</th><th class="num">Jml</th><th class="num">Total</th></tr></thead>
        <tbody>
          ${expenseRecapHtml}
          <tr style="background:#fff1f2;"><td colspan="2"><strong>Total Pengeluaran</strong></td><td class="num exp">${escapeHtml(formatRupiah(breakdown.periodExpense))}</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <h3>Rincian Buku Kas & Saldo Berjalan (${escapeHtml(periodText)})</h3>
  <table>
    <thead>
      <tr>
        <th>Tanggal</th>
        <th>Akun</th>
        <th>Kategori</th>
        <th>Uraian</th>
        <th class="num">Pemasukan</th>
        <th class="num">Pengeluaran</th>
        <th class="num">Saldo Berjalan</th>
      </tr>
    </thead>
    <tbody>${txRowsHtml}</tbody>
  </table>

  <div class="sign">
    <div>
      <p>Mengetahui,<br/>Ketua RT ${escapeHtml(rtProfile?.rt_number || '003')} / RW ${escapeHtml(rtProfile?.rw_number || '06')}</p>
      <div class="name">${escapeHtml(ketua)}</div>
    </div>
    <div>
      <p>Tangerang, ${escapeHtml(today)}<br/>Bendahara RT ${escapeHtml(rtProfile?.rt_number || '003')}</p>
      <div class="name">${escapeHtml(bendahara)}</div>
    </div>
  </div>
</body>
</html>`);
  win.document.close();
}
