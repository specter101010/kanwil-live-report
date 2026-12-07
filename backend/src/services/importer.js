import ExcelJS from 'exceljs';
import { pool } from '../db.js';
import { HttpError } from '../utils.js';
import { SPECS } from './template.js';
import { PIDANA_FIELDS, PIDANA_NARKOTIKA, PIDANA_PIDSUS_LAIN, PIDANA_PIDUM, PENDIDIKAN_LEVELS } from './analytics.js';
import { norm, isBlank, cellValue, parseNum, parseDate, parsePeriod, parseTime } from './parse.js';
import { idn } from './fmt.js';

// ----------------------------- baca workbook -----------------------------
/** Baca sheet "Data" → [{row, cells:{key:nilai}, empty}] ; kolom dicocokkan lewat nama header. */
export async function parseWorkbook(buffer, module) {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buffer); } catch { throw new HttpError(400, 'File tidak dapat dibaca / rusak. Pastikan berformat .xlsx yang valid.'); }
  const ws = wb.getWorksheet('Data');
  if (!ws) throw new HttpError(400, 'Sheet "Data" tidak ditemukan. Gunakan template dari sistem (menu Import → Unduh template).');
  const spec = SPECS[module];
  const head = new Map();
  ws.getRow(1).eachCell((c, i) => head.set(norm(cellValue(c)), i));
  const missing = spec.cols.filter((c) => !c.optional && !head.has(norm(c.header)));
  if (missing.length) throw new HttpError(400, `Kolom tidak sesuai template. Tidak ditemukan: ${missing.map((c) => `"${c.header}"`).join(', ')}`);
  const infoKeys = new Set(['kode_upt', 'nama_upt', 'periode', 'bulan', 'tanggal']);
  const rows = [];
  for (let n = 2; n <= ws.rowCount; n++) {
    const row = ws.getRow(n);
    const cells = {};
    let any = false, input = false;
    spec.cols.forEach((c) => {
      const i = head.get(norm(c.header));
      cells[c.key] = i ? cellValue(row.getCell(i)) : undefined;
      if (!isBlank(cells[c.key])) { any = true; if (!infoKeys.has(c.key)) input = true; }
    });
    if (any) rows.push({ row: n, cells, empty: !input });
  }
  if (!rows.length) throw new HttpError(400, 'File tidak berisi data');
  if (rows.length > 5000) throw new HttpError(400, 'Maksimal 5000 baris per file');
  return rows;
}

// ------------------------------- konteks -------------------------------
async function ctx() {
  const [upts] = await pool.query('SELECT id,kode,nama,nama_singkat,jenis FROM master_upt WHERE is_active=1');
  const [bidang] = await pool.query('SELECT id,kode,nama FROM master_bidang');
  const [kluster] = await pool.query('SELECT id,nama FROM master_kluster');
  const by = (arr, ...f) => { const m = new Map(); arr.forEach((x) => f.forEach((k) => m.set(norm(x[k]), x))); return m; };
  return { uptBy: by(upts, 'kode'), bidangBy: by(bidang, 'nama', 'kode'), klusterBy: by(kluster, 'nama') };
}
const mk = (row, upt, ref) => ({ row, upt: String(upt || '-'), ref, status: 'valid', message: 'Siap diimpor' });
const nameOf = (u) => u.nama_singkat || u.nama;

function parseStatus(v) {
  if (isBlank(v)) return null;
  const s = norm(v);
  if (['ada', 'ada data', 'data ada'].includes(s)) return 'ada';
  if (s === 'nihil') return 'nihil';
  if (['belum', 'belum lapor', 'blm lapor', 'belum melapor'].includes(s)) return 'belum';
  return 'invalid';
}
function parseProgram(v) {
  if (isBlank(v)) return 'belum_ada';
  const s = norm(v);
  if (/berjalan|aktif/.test(s)) return 'berjalan';
  if (/proses/.test(s)) return 'proses';
  if (/menunggu|tahun ajaran/.test(s)) return 'menunggu';
  if (/belum|tidak ada/.test(s)) return 'belum_ada';
  return null;
}
const KATEGORI = { rapat: 'Rapat', kunjungan: 'Kunjungan', pembinaan: 'Pembinaan', 'monev-audit': 'Monev-Audit', monev: 'Monev-Audit', audit: 'Monev-Audit', 'monev/audit': 'Monev-Audit', 'monev audit': 'Monev-Audit', lainnya: 'Lainnya', lain: 'Lainnya' };

/** angka bulat ≥ 0 | undefined (kosong). Menambah pesan ke errs bila tidak valid. */
function nat(v, label, errs, { int = true } = {}) {
  const n = parseNum(v);
  if (n === undefined) return undefined;
  if (Number.isNaN(n)) { errs.push(`${label} harus berupa angka`); return undefined; }
  if (n < 0) { errs.push(`${label} tidak boleh negatif`); return undefined; }
  if (int && !Number.isInteger(n)) { errs.push(`${label} harus bilangan bulat`); return undefined; }
  return n;
}
const nul = (v) => (v === undefined ? null : v);

const summarize = (results, units) => ({
  total_rows: results.length,
  valid_rows: results.filter((r) => r.status === 'valid').length,
  error_rows: results.filter((r) => r.status === 'error').length,
  duplicate_rows: results.filter((r) => r.status === 'duplicate').length,
  skipped_rows: results.filter((r) => r.status === 'skip').length,
  warn_rows: results.filter((r) => r.status === 'valid' && r.warn).length,
  to_add: units.filter((u) => !u.replace).length,
  to_update: units.filter((u) => u.replace).length,
  units_ada: units.filter((u) => u.status === 'ada').length,
  units_nihil: units.filter((u) => u.status === 'nihil').length,
});

async function existingKeys(module, units) {
  if (!units.length) return new Set();
  const keys = [...new Set(units.map((u) => u.status_key))];
  const [ex] = await pool.query('SELECT period_key,upt_id FROM report_status WHERE module=? AND period_key IN (?)', [module, keys]);
  return new Set(ex.map((e) => `${e.period_key}|${e.upt_id}`));
}
const metaKeyOf = (module, statusKey) => (module === 'umkm' ? statusKey.slice(0, 4) : statusKey);

/** Kumpulkan baris per (periode, UPT), lalu tentukan: ADA / NIHIL / belum lapor. Satu error → seluruh satker-periode dibatalkan. */
function finalizeGroups(module, groups, results, units, tableRows) {
  for (const g of groups.values()) {
    const hasErr = g.items.some((i) => i.res.status === 'error');
    if (hasErr) { g.items.forEach((i) => { if (i.res.status === 'valid') { i.res.status = 'error'; i.res.message = 'Dibatalkan: ada baris error lain pada UPT & periode yang sama'; } }); continue; }
    const nihil = g.items.filter((i) => i.kind === 'nihil'), data = g.items.filter((i) => i.kind === 'data' && i.res.status === 'valid');
    if (nihil.length && data.some((i) => i.nonzero)) { g.items.forEach((i) => { i.res.status = 'error'; i.res.message = 'Status NIHIL tetapi UPT & periode yang sama juga memiliki angka'; }); continue; }
    if (nihil.length) { units.push({ status_key: g.period, meta_key: metaKeyOf(module, g.period), upt_id: g.upt.id, upt_nama: nameOf(g.upt), status: 'nihil', rows: [] }); nihil.forEach((i) => { i.res.message = 'NIHIL — dicatat sebagai sudah lapor tanpa kegiatan'; }); continue; }
    if (!data.length) { g.items.forEach((i) => { if (i.res.status === 'valid') { i.res.status = 'skip'; i.res.message = 'Belum lapor — dilewati'; } }); continue; }
    units.push({ status_key: g.period, meta_key: metaKeyOf(module, g.period), upt_id: g.upt.id, upt_nama: nameOf(g.upt), status: 'ada', rows: data.map((i) => tableRows(i, g)) });
    data.forEach((i) => { i.res.message = 'Siap diimpor'; });
  }
}

// ------------------------------- 1. PANGAN -------------------------------
export async function validatePangan(raw) {
  const c = await ctx();
  const results = [], groups = new Map(), units = [], seen = new Set();
  for (const { row, cells: x } of raw) {
    const upt = c.uptBy.get(norm(x.kode_upt));
    const res = mk(row, upt ? nameOf(upt) : x.nama_upt || x.kode_upt, `${parsePeriod(x.periode) || '?'} · ${x.bidang || '-'}`);
    results.push(res);
    const errs = [], warns = [];
    if (!upt) errs.push('Kode UPT tidak ditemukan');
    const period = parsePeriod(x.periode);
    if (!period) errs.push('Periode tidak valid (format YYYY-MM)');
    const stt = parseStatus(x.status);
    if (stt === 'invalid') errs.push('Status harus ADA, NIHIL, atau dikosongkan');
    const v = { hasil_kg: nat(x.hasil, 'Hasil panen', errs, { int: false }), omzet: nat(x.omzet, 'Omzet', errs, { int: false }), wbp: nat(x.wbp, 'WBP bekerja', errs), upah: nat(x.upah, 'Upah WBP', errs, { int: false }) };
    const hasNum = Object.values(v).some((n) => n !== undefined);
    const bid = isBlank(x.bidang) ? null : c.bidangBy.get(norm(x.bidang));
    if (!isBlank(x.bidang) && !bid) errs.push('Bidang tidak terdaftar');
    let kind = 'blank';
    if (stt === 'nihil') kind = 'nihil';
    else if (hasNum) { kind = 'data'; if (isBlank(x.bidang)) errs.push('Bidang wajib diisi bila ada angka'); }
    else if (stt === 'ada') errs.push('Status ADA tetapi tidak ada angka');
    if (errs.length) { res.status = 'error'; res.message = errs.join('; '); }
    if (!upt || !period) continue;
    const gk = `${upt.id}|${period}`;
    if (!groups.has(gk)) groups.set(gk, { upt, period, items: [] });
    const item = { res, kind, bid, v, nonzero: Object.values(v).some((n) => n > 0) };
    if (kind === 'data' && !errs.length) {
      const dk = `${gk}|${bid.id}`;
      if (seen.has(dk)) { res.status = 'duplicate'; res.message = 'Duplikat bidang pada UPT & periode yang sama dalam file'; item.kind = 'dup'; }
      else {
        seen.add(dk);
        if ((v.hasil_kg === 0) && v.omzet > 0) warns.push('Hasil panen 0 tetapi omzet > 0');
        if (warns.length) res.warn = warns.join('; ');
      }
    }
    groups.get(gk).items.push(item);
  }
  finalizeGroups('pangan', groups, results, units, (i) => ({ bidang_id: i.bid.id, hasil_kg: nul(i.v.hasil_kg), omzet: nul(i.v.omzet), wbp: nul(i.v.wbp), upah: nul(i.v.upah) }));
  return finish('pangan', results, units);
}

// -------------------------------- 2. UMKM --------------------------------
export async function validateUmkm(raw) {
  const c = await ctx();
  const results = [], groups = new Map(), units = [], seen = new Set();
  for (const { row, cells: x } of raw) {
    const upt = c.uptBy.get(norm(x.kode_upt));
    const bulan = parsePeriod(x.bulan);
    const res = mk(row, upt ? nameOf(upt) : x.nama_upt || x.kode_upt, `${bulan || '?'} · ${x.produk || '-'}`);
    results.push(res);
    const errs = [], warns = [];
    if (!upt) errs.push('Kode UPT tidak ditemukan');
    if (!bulan) errs.push('Bulan tidak valid (format YYYY-MM)');
    const stt = parseStatus(x.status);
    if (stt === 'invalid') errs.push('Status harus ADA, NIHIL, atau dikosongkan');
    const v = { terjual: nat(x.terjual, 'Terjual', errs), omzet: nat(x.omzet, 'Omzet', errs, { int: false }), sisa_stok: nat(x.sisa, 'Sisa stok', errs) };
    const kl = isBlank(x.kluster) ? null : c.klusterBy.get(norm(x.kluster));
    const hasInput = [v.terjual, v.omzet, v.sisa_stok].some((n) => n !== undefined) || !isBlank(x.produk) || !isBlank(x.kluster);
    let kind = 'blank';
    if (stt === 'nihil') kind = 'nihil';
    else if (hasInput) {
      kind = 'data';
      if (isBlank(x.produk)) errs.push('Nama produk wajib diisi');
      if (isBlank(x.kluster)) errs.push('Kluster produk wajib diisi'); else if (!kl) errs.push(`Kluster "${x.kluster}" tidak terdaftar (lihat Ref_Kluster)`);
      if (v.terjual === undefined) errs.push('Jumlah terjual wajib diisi (isi 0 bila tidak ada)');
      if (v.omzet === undefined) errs.push('Omzet wajib diisi (isi 0 bila tidak ada)');
      if (v.omzet > 0 && v.omzet < 1000) warns.push('Omzet < Rp1.000 — pastikan satuan rupiah penuh, bukan ribuan/juta');
      if (v.terjual > 0 && v.omzet === 0) warns.push('Ada produk terjual tetapi omzet 0');
    } else if (stt === 'ada') errs.push('Status ADA tetapi tidak ada angka');
    if (errs.length) { res.status = 'error'; res.message = errs.join('; '); }
    if (!upt || !bulan) continue;
    const gk = `${upt.id}|${bulan}`;
    if (!groups.has(gk)) groups.set(gk, { upt, period: bulan, items: [] });
    const item = { res, kind, kl, v, produk: String(x.produk ?? '').trim(), nonzero: Object.values(v).some((n) => n > 0) };
    if (kind === 'data' && !errs.length) {
      const dk = `${gk}|${norm(item.produk)}`;
      if (seen.has(dk)) { res.status = 'duplicate'; res.message = 'Duplikat produk pada UPT & bulan yang sama dalam file'; item.kind = 'dup'; }
      else { seen.add(dk); if (warns.length) res.warn = warns.join('; '); }
    }
    groups.get(gk).items.push(item);
  }
  finalizeGroups('umkm', groups, results, units, (i) => ({ kluster_id: i.kl.id, produk: i.produk, terjual: nul(i.v.terjual), omzet: nul(i.v.omzet), sisa_stok: nul(i.v.sisa_stok) }));
  const years = new Set(units.map((u) => u.meta_key));
  const out = await finish('umkm', results, units);
  if (years.size > 1) out.summary.notice = `File berisi lebih dari satu tahun (${[...years].join(', ')}) — tiap tahun disimpan terpisah.`;
  return out;
}

// ---------------------------- 3. TINDAK PIDANA ----------------------------
export async function validatePidana(raw) {
  const c = await ctx();
  const results = [], units = [], seen = new Set();
  for (const { row, cells: x } of raw) {
    const upt = c.uptBy.get(norm(x.kode_upt));
    const d = parseDate(x.tanggal);
    const res = mk(row, upt ? nameOf(upt) : x.nama_upt || x.kode_upt, d?.iso || '?');
    results.push(res);
    const errs = [], warns = [];
    if (!upt) errs.push('Kode UPT tidak ditemukan');
    if (!d || d.approx) errs.push('Tanggal data tidak valid (format YYYY-MM-DD)');
    const stt = parseStatus(x.status);
    if (stt === 'invalid') errs.push('Status harus ADA, NIHIL, atau dikosongkan');
    const v = { total_penghuni: nat(x.total, 'Total penghuni', errs), jumlah_narapidana: nat(x.jumlah_narapidana, 'Jumlah narapidana', errs), overstaying: nat(x.overstaying, 'Overstaying', errs) };
    PIDANA_FIELDS.forEach((k) => { v[k] = nat(x[k], SPECS.pidana.cols.find((cc) => cc.key === k).header, errs); });
    const hasNum = Object.values(v).some((n) => n !== undefined);
    const nonzero = Object.values(v).some((n) => n > 0);
    let status = 'ada';
    if (stt === 'nihil') { status = 'nihil'; if (nonzero) errs.push('Status NIHIL tetapi ada angka'); }
    else if (!hasNum) { if (stt === 'ada') errs.push('Status ADA tetapi tidak ada angka'); else { res.status = 'skip'; res.message = 'Belum lapor — dilewati'; continue; } }
    else {
      if (v.total_penghuni === undefined) errs.push('Total penghuni wajib diisi');
      if (v.jumlah_narapidana > v.total_penghuni) errs.push('Jumlah narapidana melebihi total penghuni');
      const sum = (ks) => ks.reduce((a, k) => a + (v[k] || 0), 0);
      const kl = sum(PIDANA_NARKOTIKA) + sum(PIDANA_PIDSUS_LAIN) + sum(PIDANA_PIDUM);
      if (v.total_penghuni !== undefined && kl > v.total_penghuni) errs.push(`Jumlah klasifikasi (${idn(kl)}) melebihi total penghuni (${idn(v.total_penghuni)})`);
      else if (v.total_penghuni > 0 && kl === 0) warns.push('Belum ada klasifikasi perkara — seluruhnya akan tampil “belum terklasifikasi”');
      else if (v.total_penghuni > 0 && (v.total_penghuni - kl) / v.total_penghuni > 0.2) warns.push(`Belum terklasifikasi ${idn(v.total_penghuni - kl)} orang (> 20% dari total)`);
    }
    if (errs.length) { res.status = 'error'; res.message = errs.join('; '); continue; }
    const key = `${upt.id}|${d.iso}`;
    if (seen.has(key)) { res.status = 'duplicate'; res.message = 'Duplikat UPT & tanggal dalam file'; continue; }
    seen.add(key);
    if (warns.length) res.warn = warns.join('; ');
    if (status === 'nihil') res.message = 'NIHIL — dicatat sudah lapor';
    units.push({ status_key: d.iso, meta_key: d.iso, upt_id: upt.id, upt_nama: nameOf(upt), status, rows: status === 'ada' ? [Object.fromEntries(Object.entries(v).map(([k, n]) => [k, nul(n)]))] : [], res });
  }
  units.forEach((u) => delete u.res);
  return finish('pidana', results, units);
}

// ------------------------------ 4. PENDIDIKAN ------------------------------
export async function validatePendidikan(raw) {
  const c = await ctx();
  const results = [], units = [], seen = new Set(), sigs = new Map();
  const today = new Date().toISOString().slice(0, 10);
  const cand = [];
  for (const { row, cells: x } of raw) {
    const upt = c.uptBy.get(norm(x.kode_upt));
    const d = parseDate(x.tanggal);
    const res = mk(row, upt ? nameOf(upt) : x.nama_upt || x.kode_upt, d?.iso || '?');
    results.push(res);
    const errs = [], warns = [];
    if (!upt) errs.push('Kode UPT tidak ditemukan');
    if (!d || d.approx) errs.push('Tanggal data tidak valid (format YYYY-MM-DD)');
    const stt = parseStatus(x.status);
    if (stt === 'invalid') errs.push('Status harus ADA, NIHIL, atau dikosongkan');
    const hdr = (k) => SPECS.pendidikan.cols.find((cc) => cc.key === k).header;
    const v = { napi: nat(x.napi, hdr('napi'), errs), tahanan: nat(x.tahanan, hdr('tahanan'), errs) };
    [...PENDIDIKAN_LEVELS, 'paket_a', 'paket_b', 'paket_c', 'lulus_a', 'lulus_b', 'lulus_c'].forEach((k) => { v[k] = nat(x[k], hdr(k), errs); });
    const program = parseProgram(x.program);
    if (program === null) errs.push('Status Program tidak dikenal (Berjalan / Proses Kerja Sama / Menunggu Tahun Ajaran Baru / Belum Ada)');
    let mulai = null;
    if (!isBlank(x.mulai)) {
      const md = parseDate(x.mulai);
      if (!md) errs.push('Tanggal mulai kerja sama tidak valid'); else { mulai = md.iso; if (md.approx) warns.push('Tanggal mulai kerja sama hanya tahun — dianggap 1 Januari'); if (md.iso > today) warns.push('Tanggal mulai kerja sama di masa depan'); }
    }
    const hasNum = Object.values(v).some((n) => n !== undefined) || !isBlank(x.program) || mulai;
    let status = 'ada';
    if (stt === 'nihil') { status = 'nihil'; if (Object.values(v).some((n) => n > 0)) errs.push('Status NIHIL tetapi ada angka'); }
    else if (!hasNum) { if (stt === 'ada') errs.push('Status ADA tetapi tidak ada angka'); else { res.status = 'skip'; res.message = 'Belum lapor — dilewati'; continue; } }
    else {
      const total = (v.napi || 0) + (v.tahanan || 0);
      const lv = PENDIDIKAN_LEVELS.reduce((a, k) => a + (v[k] || 0), 0);
      if (v.napi === undefined && v.tahanan === undefined) errs.push('Jumlah napi/tahanan wajib diisi (total WBP)');
      if (lv > total) errs.push(`Jumlah jenjang pendidikan (${idn(lv)}) melebihi total WBP (${idn(total)})`);
      const peserta = (v.paket_a || 0) + (v.paket_b || 0) + (v.paket_c || 0);
      if (peserta > total) errs.push(`Peserta Paket (${idn(peserta)}) melebihi total WBP (${idn(total)})`);
      if (program === 'berjalan' && !mulai) warns.push('Program berjalan tetapi tanggal mulai kerja sama kosong');
      if (program !== 'berjalan' && peserta > 0) warns.push('Ada peserta Paket tetapi status program belum “Berjalan”');
      if (program === 'berjalan' && peserta === 0) warns.push('Program berjalan tetapi belum ada peserta');
    }
    if (errs.length) { res.status = 'error'; res.message = errs.join('; '); continue; }
    const key = `${upt.id}|${d.iso}`;
    if (seen.has(key)) { res.status = 'duplicate'; res.message = 'Duplikat UPT & tanggal dalam file'; continue; }
    seen.add(key);
    if (warns.length) res.warn = warns.join('; ');
    if (status === 'nihil') res.message = 'NIHIL — dicatat sudah lapor';
    const rowObj = status === 'ada' ? { ...Object.fromEntries(Object.entries(v).map(([k, n]) => [k, nul(n)])), status_program: program, mulai_kerjasama: mulai, mitra: isBlank(x.mitra) ? null : String(x.mitra).trim().slice(0, 150) } : null;
    const unit = { status_key: d.iso, meta_key: d.iso, upt_id: upt.id, upt_nama: nameOf(upt), status, rows: rowObj ? [rowObj] : [] };
    units.push(unit);
    if (rowObj) {
      const sig = [...Object.values(v)].map((n) => n ?? '').join('|');
      if (Object.values(v).reduce((a, n) => a + (n || 0), 0) > 0) { const k2 = `${d.iso}#${sig}`; (sigs.get(k2) || sigs.set(k2, []).get(k2)).push({ res, nama: nameOf(upt) }); }
    }
    cand.push(res);
  }
  // Validasi data identik antar satker (indikasi salin-tempel)
  for (const list of sigs.values()) {
    if (list.length < 2) continue;
    list.forEach((a) => { const others = list.filter((b) => b !== a).map((b) => b.nama).join(', '); a.res.warn = [a.res.warn, `Seluruh angka identik dengan ${others} — periksa kemungkinan data tersalin`].filter(Boolean).join('; '); });
  }
  return finish('pendidikan', results, units);
}

// -------------------------------- 5. AGENDA --------------------------------
export async function validateAgenda(raw) {
  const results = [], rows = [], seen = new Set();
  const [ex] = await pool.query('SELECT tanggal,jam_mulai,kegiatan FROM agenda');
  const existing = new Set(ex.map((e) => `${String(e.tanggal).slice(0, 10)}|${e.jam_mulai}|${norm(e.kegiatan)}`));
  for (const { row, cells: x } of raw) {
    const d = parseDate(x.tanggal);
    const res = mk(row, x.pic || '-', `${d?.iso || '?'} ${parseTime(x.mulai) || ''}`);
    results.push(res);
    const errs = [], warns = [];
    if (!d || d.approx) errs.push('Tanggal tidak valid (format YYYY-MM-DD)');
    const a = parseTime(x.mulai), b = parseTime(x.selesai);
    if (!a) errs.push('Jam mulai tidak valid (contoh 08:00)');
    if (!b) errs.push('Jam selesai tidak valid (contoh 10:00)');
    if (a && b && b <= a) errs.push('Jam selesai harus setelah jam mulai');
    if (isBlank(x.kegiatan)) errs.push('Nama kegiatan wajib diisi');
    let kategori = 'Lainnya';
    if (!isBlank(x.kategori)) { kategori = KATEGORI[norm(x.kategori)]; if (!kategori) { kategori = 'Lainnya'; warns.push(`Kategori "${x.kategori}" tidak dikenal — dimasukkan ke Lainnya`); } }
    else warns.push('Kategori kosong — dimasukkan ke Lainnya');
    if (errs.length) { res.status = 'error'; res.message = errs.join('; '); continue; }
    const key = `${d.iso}|${a}|${norm(x.kegiatan)}`;
    if (seen.has(key) || existing.has(key)) { res.status = 'duplicate'; res.message = seen.has(key) ? 'Duplikat dalam file' : 'Agenda yang sama sudah ada'; continue; }
    seen.add(key);
    if (warns.length) res.warn = warns.join('; ');
    rows.push({ tanggal: d.iso, jam_mulai: a, jam_selesai: b, kegiatan: String(x.kegiatan).trim().slice(0, 200), kategori, lokasi: isBlank(x.lokasi) ? null : String(x.lokasi).trim().slice(0, 255), pic: isBlank(x.pic) ? null : String(x.pic).trim().slice(0, 120), poin_pembahasan: isBlank(x.poin) ? null : String(x.poin).trim() });
  }
  return { results, payload: { kind: 'agenda', rows }, summary: { ...summarize(results, []), to_add: rows.length, to_update: 0, valid_rows: rows.length } };
}

async function finish(module, results, units) {
  const ex = await existingKeys(module, units);
  units.forEach((u) => { u.replace = ex.has(`${u.status_key}|${u.upt_id}`); });
  const summary = summarize(results, units);
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM master_upt WHERE is_active=1');
  summary.total_upt = n;
  summary.unit_ids = new Set(units.map((u) => u.upt_id)).size;
  return { results, payload: { kind: 'data', units }, summary };
}

export const VALIDATORS = { pangan: validatePangan, umkm: validateUmkm, pidana: validatePidana, pendidikan: validatePendidikan, agenda: validateAgenda };

// ------------------------------ simpan ke database ------------------------------
const TABLES = {
  pangan: { table: 'pangan_data', pcol: 'period', cols: ['bidang_id', 'hasil_kg', 'omzet', 'wbp', 'upah'] },
  umkm: { table: 'umkm_sales', pcol: 'bulan', cols: ['kluster_id', 'produk', 'terjual', 'omzet', 'sisa_stok'] },
  pidana: { table: 'pidana_data', pcol: 'tanggal', cols: ['total_penghuni', 'jumlah_narapidana', 'overstaying', ...PIDANA_FIELDS] },
  pendidikan: { table: 'pendidikan_data', pcol: 'tanggal', cols: ['napi', 'tahanan', ...PENDIDIKAN_LEVELS, 'paket_a', 'paket_b', 'paket_c', 'lulus_a', 'lulus_b', 'lulus_c', 'status_program', 'mulai_kerjasama', 'mitra'] },
};

/** Satu transaksi: data satker-periode yang ada di file DIGANTI seluruhnya; satker lain tidak tersentuh. */
export async function applyImport(conn, module, payload, meta, user) {
  if (module === 'agenda') {
    if (payload.rows.length) await conn.query('INSERT INTO agenda (tanggal,jam_mulai,jam_selesai,kegiatan,kategori,lokasi,pic,poin_pembahasan,created_by) VALUES ?',
      [payload.rows.map((r) => [r.tanggal, r.jam_mulai, r.jam_selesai, r.kegiatan, r.kategori, r.lokasi, r.pic, r.poin_pembahasan, user.id])]);
    return { periods: [] };
  }
  const t = TABLES[module];
  for (const u of payload.units) {
    await conn.query(`DELETE FROM ${t.table} WHERE ${t.pcol}=? AND upt_id=?`, [u.status_key, u.upt_id]);
    if (u.rows.length) await conn.query(`INSERT INTO ${t.table} (${t.pcol},upt_id,${t.cols.join(',')}) VALUES ?`, [u.rows.map((r) => [u.status_key, u.upt_id, ...t.cols.map((c) => r[c] ?? null)])]);
    await conn.query('INSERT INTO report_status (module,period_key,upt_id,status) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status)', [module, u.status_key, u.upt_id, u.status]);
  }
  const keys = [...new Set(payload.units.map((u) => u.meta_key))];
  for (const k of keys) {
    await conn.query(
      `INSERT INTO dataset_meta (module,period_key,sumber,cakupan,is_sample,updated_by) VALUES (?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE sumber=VALUES(sumber), cakupan=VALUES(cakupan), is_sample=VALUES(is_sample), updated_by=VALUES(updated_by)`,
      [module, k, meta.sumber, meta.cakupan || null, meta.is_sample ? 1 : 0, user.id]);
  }
  return { periods: keys };
}
