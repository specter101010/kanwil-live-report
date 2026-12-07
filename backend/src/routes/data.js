import { Router } from 'express';
import { pool, tx } from '../db.js';
import { HttpError, wrap, audit } from '../utils.js';
import { adminOnly, canWrite } from '../auth.js';
import { DATA_MODULES, MODULES } from '../modules.js';
import { listPeriods, resolvePeriod, getUpts } from '../services/analytics.js';
import { notifyDisplays } from '../events.js';

const r = Router();
const okModule = (m) => { if (!DATA_MODULES.includes(m)) throw new HttpError(404, 'Modul tidak dikenal'); return m; };

// Daftar periode yang tersimpan + periode yang sedang tayang
r.get('/:module', wrap(async (req, res) => {
  const module = okModule(req.params.module);
  const keyExpr = module === 'umkm' ? 'LEFT(period_key,4)' : 'period_key';
  const [rows] = await pool.query(
    `SELECT k, SUM(has_data) ada, SUM(1 - has_data) nihil, MAX(updated_at) updated_at
     FROM (
       SELECT ${keyExpr} k, upt_id, MAX(status='ada') has_data, MAX(updated_at) updated_at
       FROM report_status WHERE module=? GROUP BY ${keyExpr}, upt_id
     ) reports GROUP BY k ORDER BY k DESC`, [module]);
  const [metas] = await pool.query('SELECT period_key,sumber,cakupan,is_sample FROM dataset_meta WHERE module=?', [module]);
  const mm = new Map(metas.map((m) => [m.period_key, m]));
  const [[{ total }]] = await pool.query('SELECT COUNT(*) total FROM master_upt WHERE is_active=1');
  const act = await resolvePeriod(module);
  res.json({ module, label: MODULES[module].label, total_upt: total, active: act.key, pinned: act.pinned,
    periods: rows.map((p) => ({ key: p.k, ada: Number(p.ada), nihil: Number(p.nihil), updated_at: p.updated_at, sumber: mm.get(p.k)?.sumber || null, cakupan: mm.get(p.k)?.cakupan || null, is_sample: !!mm.get(p.k)?.is_sample })) });
}));

const VIEWS = {
  pangan: {
    cols: [['upt_nama', 'UPT'], ['bidang', 'Bidang'], ['hasil_kg', 'Hasil Panen (kg)', 1], ['omzet', 'Omzet (Rp)', 1], ['wbp', 'WBP Bekerja', 1], ['upah', 'Upah WBP (Rp)', 1]],
    sql: 'SELECT u.nama_singkat upt_nama, b.nama bidang, d.hasil_kg, d.omzet, d.wbp, d.upah FROM pangan_data d JOIN master_upt u ON u.id=d.upt_id JOIN master_bidang b ON b.id=d.bidang_id WHERE d.period=? ORDER BY u.id, b.urutan',
    arg: (k) => k,
  },
  umkm: {
    cols: [['bulan', 'Bulan'], ['upt_nama', 'UPT'], ['kluster', 'Kluster'], ['produk', 'Produk'], ['terjual', 'Terjual (pcs)', 1], ['omzet', 'Omzet (Rp)', 1], ['sisa_stok', 'Sisa Stok', 1]],
    sql: 'SELECT d.bulan, u.nama_singkat upt_nama, k.nama kluster, d.produk, d.terjual, d.omzet, d.sisa_stok FROM umkm_sales d JOIN master_upt u ON u.id=d.upt_id JOIN master_kluster k ON k.id=d.kluster_id WHERE d.bulan LIKE ? ORDER BY d.bulan, u.id, d.produk',
    arg: (k) => `${k}-%`,
  },
  pidana: {
    cols: [['upt_nama', 'UPT'], ['total_penghuni', 'Total', 1], ['bandar', 'Bandar', 1], ['pengedar', 'Pengedar', 1], ['pengguna', 'Pengguna', 1], ['tipikor', 'Tipikor', 1], ['illegal_fishing', 'Ill. Fishing', 1], ['trafficking', 'Traffick.', 1], ['money_laundering', 'Money L.', 1], ['pembunuhan', 'Pembunuhan', 1], ['pencurian', 'Pencurian', 1]],
    sql: 'SELECT u.nama_singkat upt_nama, d.* FROM pidana_data d JOIN master_upt u ON u.id=d.upt_id WHERE d.tanggal=? ORDER BY u.id',
    arg: (k) => k,
  },
  pendidikan: {
    cols: [['upt_nama', 'UPT'], ['napi', 'Napi', 1], ['tahanan', 'Tahanan', 1], ['buta_huruf', 'Buta Huruf', 1], ['sd', 'SD', 1], ['smp', 'SMP', 1], ['sma', 'SMA', 1], ['paket_a', 'Paket A', 1], ['paket_b', 'Paket B', 1], ['paket_c', 'Paket C', 1], ['status_program', 'Program'], ['mulai_kerjasama', 'Mulai KS']],
    sql: 'SELECT u.nama_singkat upt_nama, d.* FROM pendidikan_data d JOIN master_upt u ON u.id=d.upt_id WHERE d.tanggal=? ORDER BY u.id',
    arg: (k) => k,
  },
};

// Isi data satu periode (tabel generik) + status tiap satker
r.get('/:module/rows', wrap(async (req, res) => {
  const module = okModule(req.params.module);
  const period = String(req.query.period || '');
  const v = VIEWS[module];
  const [rows] = await pool.query(v.sql, [v.arg(period)]);
  const upts = await getUpts();
  const [st] = module === 'umkm'
    ? await pool.query("SELECT upt_id,status FROM report_status WHERE module='umkm' AND period_key LIKE ?", [`${period}-%`])
    : await pool.query('SELECT upt_id,status FROM report_status WHERE module=? AND period_key=?', [module, period]);
  const best = new Map();
  st.forEach((x) => { if (best.get(x.upt_id) !== 'ada') best.set(x.upt_id, x.status); });
  res.json({
    columns: v.cols.map(([key, label, num]) => ({ key, label, num: !!num })),
    rows: rows.map((x) => ({ ...x, mulai_kerjasama: x.mulai_kerjasama ? String(x.mulai_kerjasama).slice(0, 10) : null })),
    satker: upts.map((u) => ({ kode: u.kode, nama: u.nama_singkat || u.nama, status: best.get(u.id) || 'belum' })),
  });
}));

// Pasang periode tertentu di TV (null = otomatis, ikut yang terbaru)
r.put('/:module/active', canWrite, wrap(async (req, res) => {
  const module = okModule(req.params.module);
  const period = req.body?.period || null;
  if (period) {
    const keys = (await listPeriods(module)).map((p) => p.key);
    if (!keys.includes(period)) throw new HttpError(404, 'Periode tidak ditemukan');
    await pool.query('INSERT INTO settings (setting_key,setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)', [`active.${module}`, period]);
  } else await pool.query('DELETE FROM settings WHERE setting_key=?', [`active.${module}`]);
  await audit(pool, req.user, 'set_active', module, 'settings', period || 'auto', null, { period });
  notifyDisplays(module);
  res.json({ ok: true });
}));

// Ubah sumber/cakupan/penanda data contoh
r.put('/:module/meta/:period', canWrite, wrap(async (req, res) => {
  const module = okModule(req.params.module);
  const { sumber, cakupan, is_sample } = req.body || {};
  if (String(sumber || '').trim().length < 3) throw new HttpError(422, 'Sumber data wajib diisi');
  const [x] = await pool.query('UPDATE dataset_meta SET sumber=?, cakupan=?, is_sample=?, updated_by=? WHERE module=? AND period_key=?',
    [String(sumber).trim().slice(0, 255), String(cakupan || '').trim().slice(0, 80) || null, is_sample ? 1 : 0, req.user.id, module, req.params.period]);
  if (!x.affectedRows) throw new HttpError(404, 'Periode tidak ditemukan');
  await audit(pool, req.user, 'update', module, 'dataset_meta', req.params.period, null, { sumber, cakupan, is_sample });
  notifyDisplays(module);
  res.json({ ok: true });
}));

const TBL = { pangan: ['pangan_data', 'period'], umkm: ['umkm_sales', 'bulan'], pidana: ['pidana_data', 'tanggal'], pendidikan: ['pendidikan_data', 'tanggal'] };
r.delete('/:module/:period', adminOnly, wrap(async (req, res) => {
  const module = okModule(req.params.module);
  const key = req.params.period;
  const [table, col] = TBL[module];
  const like = module === 'umkm' ? `${key}-%` : key;
  const op = module === 'umkm' ? 'LIKE' : '=';
  const n = await tx(async (c) => {
    const [d] = await c.query(`DELETE FROM ${table} WHERE ${col} ${op} ?`, [like]);
    await c.query(`DELETE FROM report_status WHERE module=? AND period_key ${op} ?`, [module, like]);
    await c.query('DELETE FROM dataset_meta WHERE module=? AND period_key=?', [module, key]);
    await c.query('DELETE FROM settings WHERE setting_key=? AND setting_value=?', [`active.${module}`, key]);
    return d.affectedRows;
  });
  await audit(pool, req.user, 'delete', module, 'period', key, { rows: n }, null);
  notifyDisplays(module);
  res.json({ ok: true, rows: n });
}));

export default r;
