import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { pool, tx } from '../db.js';
import { config } from '../config.js';
import { HttpError, wrap, audit, asInt } from '../utils.js';
import { canWrite } from '../auth.js';
import { MODULES, MODULE_KEYS } from '../modules.js';
import { SPECS } from '../services/template.js';
import { VALIDATORS, applyImport } from '../services/importer.js';
import { notifyDisplays } from '../events.js';

const r = Router();
const STORE_DIR = path.resolve('storage/imports');
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const okModule = (m) => { if (!MODULE_KEYS.includes(m)) throw new HttpError(404, 'Modul tidak dikenal'); return m; };

const manualColumns = (module) => SPECS[module].cols.filter(({ key }) => key !== 'nama_upt');

r.get('/manual/:module', canWrite, wrap(async (req, res) => {
  const module = okModule(req.params.module);
  if (module === 'agenda') throw new HttpError(404, 'Gunakan menu Agenda');
  res.json(manualColumns(module));
}));

const REPORT_READS = {
  pangan: ['pangan_data', 'period', 'd.*, b.kode AS bidang, d.hasil_kg AS hasil', 'JOIN master_bidang b ON b.id=d.bidang_id', 'b.urutan'],
  umkm: ['umkm_sales', 'bulan', 'd.*, k.nama AS kluster, d.sisa_stok AS sisa', 'JOIN master_kluster k ON k.id=d.kluster_id', 'd.produk'],
  pidana: ['pidana_data', 'tanggal', 'd.*, d.total_penghuni AS total'],
  pendidikan: ['pendidikan_data', 'tanggal', 'd.*, d.status_program AS program, d.mulai_kerjasama AS mulai'],
};

r.get('/manual/:module/report', canWrite, wrap(async (req, res) => {
  const module = okModule(req.params.module);
  const view = REPORT_READS[module];
  if (!view) throw new HttpError(404, 'Gunakan menu Agenda');
  const { upt, period } = req.query;
  const pattern = ['pangan', 'umkm'].includes(module) ? /^\d{4}-(0[1-9]|1[0-2])$/ : /^\d{4}-\d{2}-\d{2}$/;
  if (typeof upt !== 'string' || typeof period !== 'string' || !pattern.test(period)) {
    throw new HttpError(422, 'Pilih UPT dan periode terlebih dahulu');
  }
  const [[unit]] = await pool.query('SELECT id FROM master_upt WHERE kode=? AND is_active=1', [upt]);
  if (!unit) throw new HttpError(404, 'UPT aktif tidak ditemukan');
  const [table, periodColumn, fields, join = '', sort] = view;
  const [[status]] = await pool.query('SELECT status FROM report_status WHERE module=? AND period_key=? AND upt_id=?', [module, period, unit.id]);
  const [rows] = status?.status === 'nihil' ? [[]] : await pool.query(
    `SELECT ${fields} FROM ${table} d ${join} WHERE d.${periodColumn}=? AND d.upt_id=?${sort ? ' ORDER BY ' + sort : ''}`,
    [period, unit.id],
  );
  const [[meta]] = await pool.query('SELECT sumber, cakupan FROM dataset_meta WHERE module=? AND period_key=?', [module, module === 'umkm' ? period.slice(0, 4) : period]);
  const keys = manualColumns(module).map(({ key }) => key);
  res.json({
    status: status?.status || (rows.length ? 'ada' : null),
    rows: rows.map((row) => Object.fromEntries(keys.filter((key) => Object.hasOwn(row, key))
      .map((key) => [key, row[key]]))),
    meta: meta || null,
  });
}));

r.post('/manual/:module', canWrite, wrap(async (req, res) => {
  const module = okModule(req.params.module);
  if (module === 'agenda') throw new HttpError(404, 'Gunakan menu Agenda');
  const { rows, sumber, cakupan } = req.body || {};
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 100 ||
      rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
    throw new HttpError(422, 'Isi 1–100 baris data');
  }
  const source = String(sumber ?? '').trim().slice(0, 255);
  if (source.length < 3) throw new HttpError(422, 'Isi sumber data');
  const keys = manualColumns(module).map(({ key }) => key);
  const raw = rows.map((row, index) => ({
    row: index + 1,
    cells: Object.fromEntries(keys.map((key) => [key, row[key] == null ? undefined : row[key]])),
    empty: false,
  }));
  const { results, payload, summary } = await VALIDATORS[module](raw);
  if (results.some((row) => row.status !== 'valid') || !payload.units.length) {
    return res.status(422).json({ message: 'Periksa kembali baris laporan', rows: results });
  }
  payload.meta = { sumber: source, cakupan: String(cakupan ?? '').trim().slice(0, 80) || null, is_sample: false };
  const id = crypto.randomUUID();
  await pool.query(
    'INSERT INTO import_sessions (id,module,filename,user_id,summary,rows_json,payload_json) VALUES (?,?,?,?,?,?,?)',
    [id, module, 'Input manual', req.user.id, JSON.stringify(summary), JSON.stringify(results), JSON.stringify(payload)],
  );
  res.status(201).json({ session_id: id, summary, rows: results });
}));

async function loadSession(id) {
  const [[s]] = await pool.query('SELECT * FROM import_sessions WHERE id=?', [id]);
  if (!s) throw new HttpError(404, 'Sesi import tidak ditemukan');
  return s;
}
const errorRows = (rows) => rows.filter((x) => x.status !== 'valid');

// --------------------------- KONFIRMASI ---------------------------
r.post('/session/:id/confirm', canWrite, wrap(async (req, res) => {
  const s = await loadSession(req.params.id);
  if (s.user_id !== req.user.id) throw new HttpError(403, 'Sesi milik pengguna lain');
  if (s.status !== 'previewed') throw new HttpError(409, `Sesi import sudah ${s.status}`);
  const summary = JSON.parse(s.summary), rows = JSON.parse(s.rows_json), payload = JSON.parse(s.payload_json);
  const { allow_partial } = req.body || {};
  const count = s.module === 'agenda' ? payload.rows.length : payload.units.length;
  if (count === 0) throw new HttpError(400, 'Tidak ada baris valid untuk diimpor');
  if ((summary.error_rows > 0 || summary.duplicate_rows > 0) && !allow_partial)
    throw new HttpError(400, 'Terdapat baris error/duplikat. Perbaiki file, atau setujui import hanya baris valid.', { code: 'NEED_PARTIAL_CONFIRM' });

  const failedRows = summary.total_rows - summary.valid_rows - summary.skipped_rows;
  let applied;
  try {
    applied = await tx((c) => applyImport(c, s.module, payload, payload.meta || {}, req.user));
  } catch (e) {
    await pool.query("UPDATE import_sessions SET status='failed' WHERE id=?", [s.id]);
    await pool.query('INSERT INTO import_history (session_id,filename,module,user_id,total_rows,success_rows,failed_rows,status,notes) VALUES (?,?,?,?,?,?,?,?,?)',
      [s.id, s.filename, s.module, req.user.id, summary.total_rows, 0, summary.total_rows, 'failed', `Transaksi dibatalkan (rollback): ${e.message}`.slice(0, 500)]);
    throw new HttpError(500, `Import gagal dan seluruh perubahan dibatalkan (rollback). ${e.message}`);
  }

  const status = failedRows > 0 ? 'partial' : 'success';
  const notes = s.module === 'agenda'
    ? `${summary.to_add} agenda ditambahkan.`
    : `${summary.units_ada} satker ADA data, ${summary.units_nihil} NIHIL (${summary.to_add} baru, ${summary.to_update} menimpa data lama). Data tersimpan.`;
  await pool.query("UPDATE import_sessions SET status='confirmed' WHERE id=?", [s.id]);
  const [h] = await pool.query('INSERT INTO import_history (session_id,filename,module,user_id,total_rows,success_rows,failed_rows,status,notes,error_report) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [s.id, s.filename, s.module, req.user.id, summary.total_rows, summary.valid_rows, failedRows, status, notes, JSON.stringify(errorRows(rows))]);
  await audit(pool, req.user, 'import', s.module, 'import_history', h.insertId, null, { filename: s.filename, ...summary, periods: applied.periods, meta: payload.meta });
  notifyDisplays(s.module);
  res.json({ ok: true, history_id: h.insertId, status, success_rows: summary.valid_rows, failed_rows: failedRows, notes, periods: applied.periods });
}));

r.post('/session/:id/cancel', canWrite, wrap(async (req, res) => {
  const s = await loadSession(req.params.id);
  if (s.user_id !== req.user.id) throw new HttpError(403, 'Sesi milik pengguna lain');
  if (s.status !== 'previewed') throw new HttpError(409, `Sesi import sudah ${s.status}`);
  const summary = JSON.parse(s.summary);
  await pool.query("UPDATE import_sessions SET status='cancelled', rows_json='[]', payload_json='{}' WHERE id=?", [s.id]);
  await pool.query('INSERT INTO import_history (session_id,filename,module,user_id,total_rows,success_rows,failed_rows,status,notes) VALUES (?,?,?,?,?,?,?,?,?)',
    [s.id, s.filename, s.module, req.user.id, summary.total_rows, 0, 0, 'cancelled', 'Dibatalkan sebelum disimpan. Tidak ada data yang berubah.']);
  res.json({ ok: true });
}));

// ----------------------------- HISTORY ----------------------------
r.get('/history', wrap(async (req, res) => {
  const { module } = req.query;
  const page = asInt(req.query.page, 1), limit = Math.min(asInt(req.query.limit, 10), 100);
  const where = module ? 'WHERE h.module=?' : '';
  const args = module ? [module] : [];
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM import_history h ${where}`, args);
  const [data] = await pool.query(
    `SELECT h.id,h.session_id,h.filename,h.module,h.total_rows,h.success_rows,h.failed_rows,h.status,h.notes,h.created_at,u.name user_name
     FROM import_history h LEFT JOIN users u ON u.id=h.user_id ${where} ORDER BY h.id DESC LIMIT ? OFFSET ?`, [...args, limit, (page - 1) * limit]);
  res.json({ data, total, page, limit, file_stored: config.storeImportFiles, modules: Object.fromEntries(MODULE_KEYS.map((m) => [m, MODULES[m].label])) });
}));

r.get('/history/:id', wrap(async (req, res) => {
  const [[h]] = await pool.query('SELECT h.*, u.name user_name FROM import_history h LEFT JOIN users u ON u.id=h.user_id WHERE h.id=?', [req.params.id]);
  if (!h) throw new HttpError(404, 'Riwayat tidak ditemukan');
  h.error_report = h.error_report ? JSON.parse(h.error_report) : [];
  res.json(h);
}));

r.get('/history/:id/error-report', wrap(async (req, res) => {
  const [[h]] = await pool.query('SELECT * FROM import_history WHERE id=?', [req.params.id]);
  if (!h) throw new HttpError(404, 'Riwayat tidak ditemukan');
  let rows = h.error_report ? JSON.parse(h.error_report) : [];
  if (!rows.length && h.session_id) {
    const [[s]] = await pool.query('SELECT rows_json FROM import_sessions WHERE id=?', [h.session_id]);
    if (s) rows = errorRows(JSON.parse(s.rows_json));
  }
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Error Report');
  ws.columns = [{ header: 'Baris', key: 'row', width: 8 }, { header: 'UPT / PIC', key: 'upt', width: 36 }, { header: 'Referensi', key: 'ref', width: 30 }, { header: 'Status', key: 'status', width: 12 }, { header: 'Keterangan', key: 'message', width: 80 }];
  ws.getRow(1).font = { bold: true };
  rows.forEach((x) => ws.addRow(x));
  res.setHeader('Content-Type', XLSX_MIME);
  res.setHeader('Content-Disposition', `attachment; filename="error-report-${h.id}.xlsx"`);
  res.send(Buffer.from(await wb.xlsx.writeBuffer()));
}));

r.get('/history/:id/file', wrap(async (req, res) => {
  const [[h]] = await pool.query('SELECT session_id, filename FROM import_history WHERE id=?', [req.params.id]);
  const p = h?.session_id ? path.join(STORE_DIR, `${h.session_id}.xlsx`) : null;
  if (!p || !fs.existsSync(p)) throw new HttpError(404, 'File asli tidak tersimpan (penyimpanan file dinonaktifkan)');
  res.download(p, h.filename);
}));

export default r;
