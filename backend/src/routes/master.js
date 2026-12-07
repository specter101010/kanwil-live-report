import { Router } from 'express';
import { pool } from '../db.js';
import { HttpError, wrap, audit } from '../utils.js';
import { adminOnly } from '../auth.js';
import { notifyDisplays } from '../events.js';

const r = Router();

const defs = {
  upt: { table: 'master_upt', fields: ['kode', 'nama', 'nama_singkat', 'jenis', 'kota', 'is_active'], list: 'SELECT * FROM master_upt ORDER BY id' },
  bidang: { table: 'master_bidang', fields: ['kode', 'nama', 'urutan'], list: 'SELECT * FROM master_bidang ORDER BY urutan' },
  kluster: { table: 'master_kluster', fields: ['nama', 'urutan'], list: 'SELECT * FROM master_kluster ORDER BY urutan, nama' },
};

r.get('/:type', wrap(async (req, res) => {
  const d = defs[req.params.type];
  if (!d) throw new HttpError(404, 'Master tidak dikenal');
  const [rows] = await pool.query(d.list);
  res.json(rows);
}));

function pick(d, body) {
  const o = {};
  for (const f of d.fields) if (body[f] !== undefined) o[f] = body[f] === '' ? null : body[f];
  return o;
}
const dupMsg = 'Data dengan kode/nama tersebut sudah ada';

r.post('/:type', adminOnly, wrap(async (req, res) => {
  const d = defs[req.params.type];
  if (!d) throw new HttpError(404, 'Master tidak dikenal');
  const data = pick(d, req.body);
  try {
    const [x] = await pool.query(`INSERT INTO ${d.table} SET ?`, [data]);
    await audit(pool, req.user, 'create', 'master_' + req.params.type, d.table, x.insertId, null, data);
    notifyDisplays('master');
    res.status(201).json({ id: x.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, dupMsg);
    throw e;
  }
}));

r.put('/:type/:id', adminOnly, wrap(async (req, res) => {
  const d = defs[req.params.type];
  if (!d) throw new HttpError(404, 'Master tidak dikenal');
  const [[before]] = await pool.query(`SELECT * FROM ${d.table} WHERE id=?`, [req.params.id]);
  if (!before) throw new HttpError(404, 'Data tidak ditemukan');
  const data = pick(d, req.body);
  try { await pool.query(`UPDATE ${d.table} SET ? WHERE id=?`, [data, req.params.id]); }
  catch (e) { if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, dupMsg); throw e; }
  await audit(pool, req.user, 'update', 'master_' + req.params.type, d.table, req.params.id, before, data);
  notifyDisplays('master');
  res.json({ ok: true });
}));

r.delete('/:type/:id', adminOnly, wrap(async (req, res) => {
  const d = defs[req.params.type];
  if (!d) throw new HttpError(404, 'Master tidak dikenal');
  if (req.params.type === 'upt') throw new HttpError(400, 'UPT tidak dihapus agar data historis tetap utuh. Nonaktifkan lewat Edit.');
  const [[before]] = await pool.query(`SELECT * FROM ${d.table} WHERE id=?`, [req.params.id]);
  if (!before) throw new HttpError(404, 'Data tidak ditemukan');
  try { await pool.query(`DELETE FROM ${d.table} WHERE id=?`, [req.params.id]); }
  catch (e) { if (e.code === 'ER_ROW_IS_REFERENCED_2') throw new HttpError(409, 'Data sudah dipakai laporan, tidak bisa dihapus.'); throw e; }
  await audit(pool, req.user, 'delete', 'master_' + req.params.type, d.table, req.params.id, before, null);
  notifyDisplays('master');
  res.json({ ok: true });
}));

export default r;
