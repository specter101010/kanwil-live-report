import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { pool, tx } from '../db.js';

try {
  const columns = [
    ['pidana_data', 'jumlah_narapidana', 'INT UNSIGNED NULL'],
    ['pidana_data', 'overstaying', 'INT UNSIGNED NULL'],
    ['pidana_data', 'pelecehan_seksual', 'INT UNSIGNED NULL'],
    ['pidana_data', 'penipuan', 'INT UNSIGNED NULL'],
    ['pidana_data', 'penganiayaan', 'INT UNSIGNED NULL'],
    ['pidana_data', 'perampokan', 'INT UNSIGNED NULL'],
    ['agenda', 'penting', 'TINYINT(1) NOT NULL DEFAULT 0'],
  ];
  for (const [table, column, definition] of columns) {
    const [rows] = await pool.query(
      'SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?',
      [table, column],
    );
    if (!rows.length) await pool.query('ALTER TABLE ?? ADD COLUMN ?? ' + definition, [table, column]);
  }
  const { days } = JSON.parse(readFileSync(new URL('../seed/real-data.json', import.meta.url), 'utf8'));
  await tx(async (conn) => {
    for (const [date, entries] of Object.entries(days)) {
      for (const entry of entries) {
        if (!Number.isInteger(entry.napi) || !Number.isInteger(entry.tahanan)) continue;
        await conn.query(
          `UPDATE pidana_data p
           JOIN master_upt u ON u.id = p.upt_id
           JOIN dataset_meta m ON m.module = 'pidana' AND m.period_key = p.tanggal
           SET p.jumlah_narapidana = ?, p.overstaying = COALESCE(p.overstaying, ?)
           WHERE p.tanggal = ? AND u.kode = ? AND p.total_penghuni = ?
             AND p.jumlah_narapidana IS NULL AND m.sumber = 'Papan Kontrol Harian Kanwil' AND m.is_sample = 0`,
          [entry.napi, entry.overstaying ?? null, date, entry.kode, entry.napi + entry.tahanan],
        );
      }
    }
  });
  console.log('Kolom TV siap. Data lama tetap tersimpan.');
} finally {
  await pool.end();
}
