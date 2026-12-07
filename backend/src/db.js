import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: process.env.VERCEL ? 3 : 10,
  dateStrings: true,     // DATE/DATETIME dikembalikan sebagai string
  decimalNumbers: true,  // DECIMAL dikembalikan sebagai number
  charset: 'utf8mb4',
});

/** Jalankan fn di dalam transaksi. Error => rollback penuh. */
export async function tx(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
