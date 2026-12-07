import 'dotenv/config';
import { pool } from '../db.js';
import { buildSeedStatements } from './data.js';

const conn = await pool.getConnection();
try {
  for (const s of buildSeedStatements()) await conn.query(s);
  const [[a]] = await conn.query('SELECT COUNT(*) n FROM master_upt');
  const [[b]] = await conn.query('SELECT COUNT(*) n FROM report_status');
  const [[c]] = await conn.query('SELECT COUNT(*) n FROM agenda');
  console.log(`✔ Seed selesai: ${a.n} UPT, ${b.n} status pelaporan, ${c.n} agenda`);
  console.log('  Login: admin / admin123  |  operator / operator123  |  viewer / viewer123');
} finally { conn.release(); await pool.end(); }
