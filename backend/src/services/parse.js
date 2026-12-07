// Pembaca nilai sel Excel yang toleran: angka format Indonesia, tanggal berbagai bentuk, jam, periode.
import { BULAN_ID } from './fmt.js';

export const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
export const isBlank = (v) => v === null || v === undefined || ['', '-', '–'].includes(String(v).trim());
const pad = (n) => String(n).padStart(2, '0');

export function cellValue(c) {
  const v = c.value;
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('result' in v) return v.result;
    if ('richText' in v) return v.richText.map((t) => t.text).join('');
    if ('text' in v) return v.text;
  }
  return v;
}

/** undefined = kosong · NaN = bukan angka · number = nilai. Mengerti "Rp 1.500.000", "1.500.000", "1,5". */
export function parseNum(v) {
  if (isBlank(v)) return undefined;
  if (typeof v === 'number') return v;
  let s = String(v).trim().replace(/^rp\.?\s*/i, '').replace(/\s/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

const validIso = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
};
const monthIdx = (name) => {
  const s = norm(name);
  const i = BULAN_ID.findIndex((b) => b.toLowerCase() === s || b.toLowerCase().slice(0, 3) === s.slice(0, 3));
  return i >= 0 ? i + 1 : 0;
};

/** undefined = kosong · null = tidak valid · {iso, approx} (approx = hanya tahun/bulan yang diisi). */
export function parseDate(v) {
  if (isBlank(v)) return undefined;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : { iso: v.toISOString().slice(0, 10) };
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) return { iso: new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10) };
    if (Number.isInteger(v) && v >= 1950 && v <= 2100) return { iso: `${v}-01-01`, approx: true };
    return null;
  }
  const s = String(v).trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) { const iso = validIso(+m[1], +m[2], +m[3]); return iso ? { iso } : null; }
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) { const iso = validIso(+m[3], +m[2], +m[1]); return iso ? { iso } : null; }
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/)) && monthIdx(m[2])) { const iso = validIso(+m[3], monthIdx(m[2]), +m[1]); return iso ? { iso } : null; }
  if ((m = s.match(/^(\d{4})-(\d{2})$/))) return +m[2] >= 1 && +m[2] <= 12 ? { iso: `${s}-01`, approx: true } : null;
  if (/^\d{4}$/.test(s)) return { iso: `${s}-01-01`, approx: true };
  return null;
}

/** 'YYYY-MM' · undefined = kosong · null = tidak valid */
export function parsePeriod(v) {
  if (isBlank(v)) return undefined;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 7);
  const s = String(v).trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})(-\d{1,2})?$/))) return +m[2] >= 1 && +m[2] <= 12 ? `${m[1]}-${pad(m[2])}` : null;
  if ((m = s.match(/^(\d{1,2})[/-](\d{4})$/))) return +m[1] >= 1 && +m[1] <= 12 ? `${m[2]}-${pad(m[1])}` : null;
  if ((m = s.match(/^([A-Za-z]+)\s+(\d{4})$/)) && monthIdx(m[1])) return `${m[2]}-${pad(monthIdx(m[1]))}`;
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 7);
  return null;
}

/** 'HH:MM' · undefined = kosong · null = tidak valid */
export function parseTime(v) {
  if (isBlank(v)) return undefined;
  if (v instanceof Date) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`;
  if (typeof v === 'number' && v >= 0 && v < 1) { const t = Math.round(v * 1440); return `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`; }
  const m = String(v).trim().match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?$/);
  return m && +m[1] < 24 && +m[2] < 60 ? `${pad(m[1])}:${m[2]}` : null;
}
