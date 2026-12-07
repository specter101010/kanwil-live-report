import { pool } from './db.js';

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export async function audit(db, user, action, module, refType, refId, before = null, after = null) {
  await (db || pool).query(
    'INSERT INTO audit_logs (user_id, username, action, module, ref_type, ref_id, before_json, after_json) VALUES (?,?,?,?,?,?,?,?)',
    [user?.id ?? null, user?.username ?? null, action, module, refType, refId == null ? null : String(refId),
      before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after)]
  );
}

export const asInt = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : d; };
export const csvList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

// ---------------------------- tanggal & zona waktu ----------------------------
/** { date:'YYYY-MM-DD', time:'HH:MM' } pada zona waktu tertentu (default WIB). */
export function nowIn(tz = 'Asia/Jakarta', at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** Senin dari minggu yang memuat tanggal iso. */
export const mondayOf = (iso) => { const wd = new Date(iso + 'T00:00:00Z').getUTCDay(); return addDays(iso, -((wd + 6) % 7)); };
