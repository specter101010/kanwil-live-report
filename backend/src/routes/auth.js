import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { HttpError, wrap, audit } from '../utils.js';
import { auth, signToken } from '../auth.js';

const r = Router();

r.post('/login', wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const [[u]] = await pool.query('SELECT * FROM users WHERE username=? AND is_active=1', [username || '']);
  if (!u || !bcrypt.compareSync(password || '', u.password_hash)) throw new HttpError(401, 'Username atau password salah');
  const user = { id: u.id, username: u.username, name: u.name, role: u.role };
  await audit(pool, user, 'login', 'auth', 'user', u.id);
  res.json({ token: signToken(user), user });
}));

r.get('/me', auth, (req, res) => res.json({ user: req.user }));

r.put('/password', auth, wrap(async (req, res) => {
  const { old_password, new_password } = req.body || {};
  if (!new_password || new_password.length < 6) throw new HttpError(422, 'Password baru minimal 6 karakter');
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id=?', [req.user.id]);
  if (!bcrypt.compareSync(old_password || '', u.password_hash)) throw new HttpError(400, 'Password lama salah');
  await pool.query('UPDATE users SET password_hash=? WHERE id=?', [bcrypt.hashSync(new_password, 10), req.user.id]);
  await audit(pool, req.user, 'change_password', 'auth', 'user', req.user.id);
  res.json({ ok: true });
}));

export default r;
