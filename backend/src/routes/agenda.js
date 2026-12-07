import { Router } from 'express';
import { pool } from '../db.js';
import { HttpError, wrap, audit, nowIn, addDays } from '../utils.js';
import { canWrite } from '../auth.js';
import { agendaStatus, mapAgenda } from '../services/analytics.js';
import { getTvConfig } from '../services/tvconfig.js';
import { parseDate, parseTime } from '../services/parse.js';
import { notifyDisplays } from '../events.js';

const r = Router();
const KATEGORI = ['Rapat', 'Kunjungan', 'Pembinaan', 'Monev-Audit', 'Lainnya'];

function clean(b) {
  const errors = [];
  const d = parseDate(b.tanggal), a = parseTime(b.jam_mulai), e = parseTime(b.jam_selesai);
  if (!d || d.approx) errors.push({ field: 'tanggal', message: 'Tanggal tidak valid' });
  if (!a) errors.push({ field: 'jam_mulai', message: 'Jam mulai tidak valid (HH:MM)' });
  if (!e) errors.push({ field: 'jam_selesai', message: 'Jam selesai tidak valid (HH:MM)' });
  if (a && e && e <= a) errors.push({ field: 'jam_selesai', message: 'Jam selesai harus setelah jam mulai' });
  if (!String(b.kegiatan || '').trim()) errors.push({ field: 'kegiatan', message: 'Nama kegiatan wajib diisi' });
  if (!KATEGORI.includes(b.kategori)) errors.push({ field: 'kategori', message: 'Kategori tidak valid' });
  if (errors.length) throw new HttpError(422, 'Validasi gagal', { errors });
  const t = (v, n) => (String(v ?? '').trim() ? String(v).trim().slice(0, n) : null);
  return { tanggal: d.iso, jam_mulai: a, jam_selesai: e, kegiatan: String(b.kegiatan).trim().slice(0, 200), kategori: b.kategori, penting: b.penting === true ? 1 : 0, lokasi: t(b.lokasi, 255), pic: t(b.pic, 120), poin_pembahasan: t(b.poin_pembahasan, 5000) };
}

// ?scope=upcoming (default: hari ini dst) | all | past ; ?from=&to=&q=
r.get('/', wrap(async (req, res) => {
  const cfg = await getTvConfig();
  const now = nowIn(cfg.timezone);
  const { scope = 'upcoming', q, from, to } = req.query;
  const where = [], args = [];
  if (from) { where.push('tanggal>=?'); args.push(from); }
  if (to) { where.push('tanggal<=?'); args.push(to); }
  if (!from && !to) {
    if (scope === 'upcoming') { where.push('tanggal>=?'); args.push(now.date); }
    else if (scope === 'past') { where.push('tanggal<?'); args.push(now.date); }
  }
  if (q) { where.push('(kegiatan LIKE ? OR pic LIKE ? OR lokasi LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const W = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(`SELECT * FROM agenda ${W} ORDER BY tanggal ${scope === 'past' ? 'DESC' : 'ASC'}, jam_mulai LIMIT 500`, args);
  res.json({ today: now.date, now: now.time, data: rows.map((a) => ({ ...mapAgenda(a), status: agendaStatus(mapAgenda(a), now) })) });
}));

r.post('/', canWrite, wrap(async (req, res) => {
  const d = clean(req.body || {});
  const [x] = await pool.query('INSERT INTO agenda SET ?', [{ ...d, created_by: req.user.id }]);
  await audit(pool, req.user, 'create', 'agenda', 'agenda', x.insertId, null, d);
  notifyDisplays('agenda');
  res.status(201).json({ id: x.insertId });
}));

r.put('/:id', canWrite, wrap(async (req, res) => {
  const [[before]] = await pool.query('SELECT * FROM agenda WHERE id=?', [req.params.id]);
  if (!before) throw new HttpError(404, 'Agenda tidak ditemukan');
  const d = clean(req.body || {});
  await pool.query('UPDATE agenda SET ? WHERE id=?', [d, before.id]);
  await audit(pool, req.user, 'update', 'agenda', 'agenda', before.id, mapAgenda(before), d);
  notifyDisplays('agenda');
  res.json({ ok: true });
}));

r.post('/:id/cancel', canWrite, wrap(async (req, res) => {
  const [[before]] = await pool.query('SELECT * FROM agenda WHERE id=?', [req.params.id]);
  if (!before) throw new HttpError(404, 'Agenda tidak ditemukan');
  const val = req.body?.dibatalkan === false ? 0 : 1;
  await pool.query('UPDATE agenda SET dibatalkan=? WHERE id=?', [val, before.id]);
  await audit(pool, req.user, val ? 'cancel' : 'update', 'agenda', 'agenda', before.id, { dibatalkan: !!before.dibatalkan }, { dibatalkan: !!val });
  notifyDisplays('agenda');
  res.json({ ok: true });
}));

r.post('/:id/duplicate', canWrite, wrap(async (req, res) => {
  const [[src]] = await pool.query('SELECT * FROM agenda WHERE id=?', [req.params.id]);
  if (!src) throw new HttpError(404, 'Agenda tidak ditemukan');
  const date = parseDate(req.body?.tanggal) || { iso: addDays(String(src.tanggal).slice(0, 10), 7) };
  const [x] = await pool.query('INSERT INTO agenda SET ?', [{ tanggal: date.iso, jam_mulai: src.jam_mulai, jam_selesai: src.jam_selesai, kegiatan: src.kegiatan, kategori: src.kategori, penting: src.penting, lokasi: src.lokasi, pic: src.pic, poin_pembahasan: src.poin_pembahasan, created_by: req.user.id }]);
  await audit(pool, req.user, 'create', 'agenda', 'agenda', x.insertId, null, { duplicated_from: src.id });
  notifyDisplays('agenda');
  res.status(201).json({ id: x.insertId });
}));

r.delete('/:id', canWrite, wrap(async (req, res) => {
  const [[before]] = await pool.query('SELECT * FROM agenda WHERE id=?', [req.params.id]);
  if (!before) throw new HttpError(404, 'Agenda tidak ditemukan');
  await pool.query('DELETE FROM agenda WHERE id=?', [before.id]);
  await audit(pool, req.user, 'delete', 'agenda', 'agenda', before.id, mapAgenda(before), null);
  notifyDisplays('agenda');
  res.json({ ok: true });
}));

export default r;
