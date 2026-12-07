import { pool } from '../db.js';
import { MODULE_KEYS, MODULES } from '../modules.js';

export const DEFAULT_TV = {
  kanwil_nama: 'Kanwil Ditjenpas Sumatera Selatan',
  timezone: 'Asia/Jakarta',
  auto_rotate: true,
  default_duration: 30,       // detik per slide (bisa dioverride per slide)
  running_text: '',           // teks berjalan di slide Agenda (opsional)
  top_n: 3,                   // jumlah satker pada daftar "Top" (Tindak Pidana)
  slides: MODULE_KEYS.map((key) => ({ key, enabled: true, duration: null })),
};

const clampSec = (v, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(300, Math.max(5, n)) : d; };

/** Gabungkan config tersimpan dengan default (slide baru otomatis ikut, slide usang dibuang). */
export function normalizeTv(raw = {}) {
  const d = DEFAULT_TV;
  const stored = Array.isArray(raw.slides) ? raw.slides.filter((s) => MODULES[s.key]) : [];
  const seen = new Set();
  const slides = [...stored, ...d.slides.filter((s) => !stored.some((x) => x.key === s.key))]
    .filter((s) => (seen.has(s.key) ? false : (seen.add(s.key), true)))
    .map((s) => ({ key: s.key, enabled: s.enabled !== false, duration: s.duration ? clampSec(s.duration, null) : null }));
  const tz = String(raw.timezone || d.timezone);
  let tzOk = d.timezone;
  try { new Intl.DateTimeFormat('id-ID', { timeZone: tz }); tzOk = tz; } catch { /* zona waktu tidak valid */ }
  return {
    kanwil_nama: String(raw.kanwil_nama || d.kanwil_nama).slice(0, 120),
    timezone: tzOk,
    auto_rotate: raw.auto_rotate !== false,
    default_duration: clampSec(raw.default_duration, d.default_duration),
    running_text: String(raw.running_text ?? d.running_text).slice(0, 500),
    top_n: Math.min(10, Math.max(1, Number(raw.top_n) || d.top_n)),
    slides,
  };
}

export async function getTvConfig() {
  const [[row]] = await pool.query("SELECT setting_value FROM settings WHERE setting_key='tv.config'");
  let raw = {};
  try { raw = row ? JSON.parse(row.setting_value) : {}; } catch { raw = {}; }
  return normalizeTv(raw);
}

export async function saveTvConfig(cfg) {
  const n = normalizeTv(cfg);
  if (!n.slides.some((s) => s.enabled)) return { error: 'Minimal satu slide harus aktif' };
  await pool.query("INSERT INTO settings (setting_key,setting_value) VALUES ('tv.config',?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)", [JSON.stringify(n)]);
  return { config: n };
}
