import 'dotenv/config';
import { pool, tx } from '../db.js';
import { PIDANA_FIELDS } from '../services/analytics.js';

const date = process.argv[2];
const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') ? new Date(date) : null;

try {
  if (!parsed || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('Gunakan npm run db:demo-pidana -- YYYY-MM-DD dengan tanggal kosong.');
  }

  await tx(async (conn) => {
    const [[report]] = await conn.query(
      "SELECT 1 AS present FROM pidana_data WHERE tanggal=? UNION ALL SELECT 1 FROM report_status WHERE module='pidana' AND period_key=? LIMIT 1",
      [date, date],
    );
    if (report) throw new Error('Tanggal sudah berisi laporan. Pilih tanggal lain.');
    const [upts] = await conn.query('SELECT id FROM master_upt WHERE is_active=1 ORDER BY id');
    if (!upts.length) throw new Error('Master UPT belum tersedia.');
    await conn.query(
      "INSERT INTO dataset_meta (module,period_key,sumber,cakupan,is_sample) VALUES ('pidana',?,'Simulasi pengujian tabel','Data sintetis',1)",
      [date],
    );
    const fields = PIDANA_FIELDS.filter((key) => key !== 'pidum_lain');
    const rows = upts.map(({ id }, index) => {
      const counts = fields.map((key, column) => {
        if (key === 'pidsus_lain') return 0;
        return (index * 17 + column * 11) % 43 + 1;
      });
      const totalPenghuni = counts.reduce((sum, count) => sum + count, 12);
      const jumlahNarapidana = totalPenghuni - 12;
      const overstaying = (index * 3 + 1) % 9;
      return [date, id, totalPenghuni, jumlahNarapidana, overstaying, ...counts];
    });
    await conn.query('INSERT INTO pidana_data (tanggal,upt_id,total_penghuni,jumlah_narapidana,overstaying,' + fields.join(',') + ') VALUES ?', [rows]);
    await conn.query('INSERT INTO report_status (module,period_key,upt_id,status) VALUES ?',
      [upts.map(({ id }) => ['pidana', date, id, 'ada'])]);
  });
  console.log(`Data simulasi tersimpan pada ${date}.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
