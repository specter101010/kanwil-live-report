import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { config } from './config.js';
import { pool } from './db.js';
import { auth } from './auth.js';
import authRoutes from './routes/auth.js';
import masterRoutes from './routes/master.js';
import dataRoutes from './routes/data.js';
import agendaRoutes from './routes/agenda.js';
import importRoutes from './routes/imports.js';
import { auditRouter, usersRouter, dashboardRouter } from './routes/misc.js';
import { displayRouter, tvAdminRouter } from './routes/display.js';

const app = express();
app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',') }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); } catch { res.status(500).json({ ok: false }); }
});

// Publik (layar TV)
app.use('/api/auth', authRoutes);
app.use('/api/display', displayRouter);

// Admin (wajib login)
app.use('/api', auth);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/master', masterRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/agenda', agendaRoutes);
app.use('/api/imports', importRoutes);
app.use('/api/audit-logs', auditRouter);
app.use('/api/users', usersRouter);
app.use('/api/tv-admin', tvAdminRouter);

app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.status) return res.status(err.status).json({ message: err.message, ...err.extra });
  if (err instanceof multer.MulterError) return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? `Ukuran file melebihi ${config.maxUploadMb} MB` : err.message });
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan pada server' });
});

export default app;
