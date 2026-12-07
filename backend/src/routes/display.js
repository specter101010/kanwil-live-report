import { Router } from 'express';
import { pool } from '../db.js';
import { wrap, audit } from '../utils.js';
import { canWrite } from '../auth.js';
import { bus, notifyDisplays } from '../events.js';
import { MODULES } from '../modules.js';
import { getTvConfig, saveTvConfig, normalizeTv } from '../services/tvconfig.js';
import { buildPangan, buildUmkm, buildPidana, buildPendidikan, buildAgenda, getUpts } from '../services/analytics.js';
import { HttpError } from '../utils.js';

// ------------------------ PUBLIK (dipakai layar TV) ------------------------
export const displayRouter = Router();

// Satu panggilan berisi seluruh 5 modul. Satu modul gagal tidak menjatuhkan layar lainnya.
displayRouter.get('/tv', wrap(async (_req, res) => {
  const cfg = await getTvConfig();
  const safe = async (module, fn) => { try { return await fn(); } catch (e) { console.error(`[tv:${module}]`, e); return { module, error: true }; } };
  const [pangan, umkm, pidana, pendidikan, agenda] = await Promise.all([
    safe('pangan', () => buildPangan()), safe('umkm', () => buildUmkm()), safe('pidana', () => buildPidana(undefined, cfg.top_n)),
    safe('pendidikan', () => buildPendidikan()), safe('agenda', () => buildAgenda(cfg)),
  ]);
  const upts = await getUpts();
  res.json({
    server_time: Date.now(),
    config: { kanwil_nama: cfg.kanwil_nama, timezone: cfg.timezone, auto_rotate: cfg.auto_rotate, default_duration: cfg.default_duration,
      slides: cfg.slides.map((s) => ({ ...s, label: MODULES[s.key].label, title: MODULES[s.key].title, duration: s.duration || cfg.default_duration })) },
    total_upt: upts.length,
    modules: { pangan, umkm, pidana, pendidikan, agenda },
  });
}));

// Server-Sent Events: TV langsung refresh saat data/pengaturan berubah
displayRouter.get('/stream', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 5000\n\n');
  const onUpdate = (p) => res.write(`event: update\ndata: ${JSON.stringify(p)}\n\n`);
  bus.on('update', onUpdate);
  const hb = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(hb); bus.off('update', onUpdate); });
});

// ------------------------ ADMIN: PENGATURAN TV ------------------------
export const tvAdminRouter = Router();
tvAdminRouter.get('/config', wrap(async (_req, res) => {
  const cfg = await getTvConfig();
  res.json({ ...cfg, slides: cfg.slides.map((s) => ({ ...s, label: MODULES[s.key].label })) });
}));
tvAdminRouter.put('/config', canWrite, wrap(async (req, res) => {
  const before = await getTvConfig();
  const out = await saveTvConfig(normalizeTv(req.body || {}));
  if (out.error) throw new HttpError(422, out.error);
  await audit(pool, req.user, 'update', 'tv_config', 'settings', 'tv.config', before, out.config);
  notifyDisplays('config');
  res.json({ ok: true, config: out.config });
}));
