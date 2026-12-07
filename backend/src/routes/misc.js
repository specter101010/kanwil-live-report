import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { HttpError, wrap, audit, asInt } from '../utils.js';
import { adminOnly } from '../auth.js';
import { MODULE_KEYS } from '../modules.js';
import { moduleSummary } from '../services/analytics.js';
import { getTvConfig } from '../services/tvconfig.js';

// ---------------- AUDIT ----------------
export const auditRouter = Router();
auditRouter.get('/', wrap(async (req, res) => {
  const { module, action, search } = req.query;
  const page = asInt(req.query.page, 1), limit = Math.min(asInt(req.query.limit, 15), 100);
  const where = [], args = [];
  if (module) { where.push('module=?'); args.push(module); }
  if (action) { where.push('action=?'); args.push(action); }
  if (search) { where.push('(username LIKE ? OR ref_id LIKE ?)'); args.push(`%${search}%`, `%${search}%`); }
  const W = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM audit_logs ${W}`, args);
  const [data] = await pool.query(`SELECT * FROM audit_logs ${W} ORDER BY id DESC LIMIT ? OFFSET ?`, [...args, limit, (page - 1) * limit]);
  res.json({ data, total, page, limit });
}));

// ---------------- USERS ----------------
export const usersRouter = Router();
usersRouter.use(adminOnly);
usersRouter.get('/', wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT id,username,name,role,is_active,created_at FROM users ORDER BY id');
  res.json(rows);
}));
usersRouter.post('/', wrap(async (req, res) => {
  const { username, name, password, role = 'operator' } = req.body || {};
  if (!username || !name || !password || password.length < 6) throw new HttpError(422, 'Username, nama, dan password (min. 6 karakter) wajib diisi');
  if (!['admin', 'operator', 'viewer'].includes(role)) throw new HttpError(422, 'Role tidak valid');
  try {
    const [x] = await pool.query('INSERT INTO users (username,name,password_hash,role) VALUES (?,?,?,?)', [username, name, bcrypt.hashSync(password, 10), role]);
    await audit(pool, req.user, 'create', 'user', 'users', x.insertId, null, { username, name, role });
    res.status(201).json({ id: x.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Username sudah dipakai');
    throw e;
  }
}));
usersRouter.put('/:id', wrap(async (req, res) => {
  const { name, role, is_active, password } = req.body || {};
  const [[before]] = await pool.query('SELECT id,username,name,role,is_active FROM users WHERE id=?', [req.params.id]);
  if (!before) throw new HttpError(404, 'User tidak ditemukan');
  if (Number(req.params.id) === req.user.id && (is_active === 0 || is_active === false || (role && role !== 'admin')))
    throw new HttpError(400, 'Anda tidak dapat menonaktifkan atau menurunkan role akun sendiri');
  const set = {};
  if (name) set.name = name;
  if (role) set.role = role;
  if (is_active !== undefined) set.is_active = is_active ? 1 : 0;
  if (password) { if (password.length < 6) throw new HttpError(422, 'Password minimal 6 karakter'); set.password_hash = bcrypt.hashSync(password, 10); }
  if (Object.keys(set).length) await pool.query('UPDATE users SET ? WHERE id=?', [set, req.params.id]);
  await audit(pool, req.user, 'update', 'user', 'users', req.params.id, before, { ...set, password_hash: undefined });
  res.json({ ok: true });
}));

// ---------------- BERANDA ADMIN ----------------
export const dashboardRouter = Router();
dashboardRouter.get('/', wrap(async (_req, res) => {
  const cfg = await getTvConfig();
  const modules = {};
  for (const m of MODULE_KEYS) modules[m] = await moduleSummary(m, cfg);
  const [imports] = await pool.query('SELECT h.id,h.filename,h.module,h.status,h.success_rows,h.failed_rows,h.created_at,u.name user_name FROM import_history h LEFT JOIN users u ON u.id=h.user_id ORDER BY h.id DESC LIMIT 5');
  const [logs] = await pool.query('SELECT id,username,action,module,ref_id,created_at FROM audit_logs ORDER BY id DESC LIMIT 8');
  const [[{ upt }]] = await pool.query('SELECT COUNT(*) upt FROM master_upt WHERE is_active=1');
  res.json({ kanwil: cfg.kanwil_nama, upt_count: upt, modules, imports, logs });
}));
