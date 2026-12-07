import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { HttpError } from './utils.js';

export const signToken = (user) =>
  jwt.sign({ id: user.id, username: user.username, name: user.name, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpires });

export function auth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : req.query.token;
  if (!token) return next(new HttpError(401, 'Silakan login terlebih dahulu'));
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    next();
  } catch {
    next(new HttpError(401, 'Sesi berakhir, silakan login ulang'));
  }
}
export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'Anda tidak memiliki akses untuk aksi ini'));

export const canWrite = requireRole('admin', 'operator');
export const adminOnly = requireRole('admin');
