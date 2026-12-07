// Pembangun data seed (deterministik).
// RIIL : 20 UPT + data Tindak Pidana (Papan Kontrol 9 Nov 2026).
// CONTOH: Pangan, UMKM, Pendidikan, Agenda (ditandai "DATA CONTOH" di TV sampai diganti data asli).
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261116);
const between = (a, b) => a + R() * (b - a);
const int = (a, b) => Math.round(between(a, b));
const pick = (arr) => arr[Math.floor(R() * arr.length)];

const REAL = JSON.parse(readFileSync(new URL('./real-data.json', import.meta.url), 'utf8'));
export const UPT = REAL.upt;
const LAST_DAY = Object.keys(REAL.days).sort().pop();
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = (iso) => addDays(iso, -((new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7));

export const BIDANG = [[1, 'PERTANIAN', 'Pertanian'], [2, 'PETERNAKAN', 'Peternakan'], [3, 'PERIKANAN', 'Perikanan'], [4, 'PERKEBUNAN', 'Perkebunan'], [5, 'HORTIKULTURA', 'Hortikultura']];
export const KLUSTER = ['Makanan', 'Minuman', 'Kerajinan', 'Home Care', 'Peternakan', 'Lainnya'];
const PRODUK = { 1: ['Kue Kering', 'Keripik Pisang', 'Pempek Kering', 'Kemplang'], 2: ['Kopi Bubuk', 'Teh Herbal', 'Jahe Instan'], 3: ['Tas Rajut', 'Anyaman Rotan', 'Songket Mini', 'Dompet Kulit'], 4: ['Sabun Cuci Piring', 'Pel Wangi', 'Sabun Tangan'], 5: ['Telur Asin', 'Abon Ayam'], 6: ['Bingkai Foto', 'Pot Semen'] };

const sq = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`);
function inserts(table, cols, rows, chunk = 200) {
  const out = [];
  for (let i = 0; i < rows.length; i += chunk) out.push(`INSERT INTO ${table} (${cols.join(',')}) VALUES\n` + rows.slice(i, i + chunk).map((r) => '(' + r.map(sq).join(',') + ')').join(',\n') + ';');
  return out;
}

export function buildSeedStatements(today = process.env.SEED_TODAY || new Date().toISOString().slice(0, 10)) {
  const st = ['SET FOREIGN_KEY_CHECKS=0;'];
  for (const t of ['audit_logs', 'import_history', 'import_sessions', 'settings', 'agenda', 'pendidikan_data', 'pidana_data', 'umkm_sales', 'pangan_data', 'report_status', 'dataset_meta', 'master_kluster', 'master_bidang', 'master_upt', 'users']) st.push(`TRUNCATE TABLE ${t};`);
  st.push('SET FOREIGN_KEY_CHECKS=1;');
  st.push(...inserts('users', ['id', 'username', 'name', 'password_hash', 'role'], [
    [1, 'admin', 'Administrator', bcrypt.hashSync('admin123', 10), 'admin'],
    [2, 'operator', 'Operator Kantor', bcrypt.hashSync('operator123', 10), 'operator'],
    [3, 'viewer', 'Pimpinan (Hanya Lihat)', bcrypt.hashSync('viewer123', 10), 'viewer'],
  ]));
  st.push(...inserts('master_upt', ['id', 'kode', 'nama', 'nama_singkat', 'jenis', 'kota'], UPT.map((u, i) => [i + 1, u.kode, u.nama, u.nama_singkat, u.jenis, u.kota])));
  st.push(...inserts('master_bidang', ['id', 'kode', 'nama', 'urutan'], BIDANG.map((b, i) => [b[0], b[1], b[2], i + 1])));
  st.push(...inserts('master_kluster', ['id', 'nama', 'urutan'], KLUSTER.map((k, i) => [i + 1, k, i + 1])));

  const status = []; // [module, key, upt_id, status]
  const meta = [];   // [module, key, sumber, cakupan, is_sample]

  // ---------------- PANGAN (contoh): 2026-09 & 2026-10 ----------------
  const pangan = [];
  const BID_UPT = { 'LPL-PLG': [2, 3, 5], 'LPKA-PLG': [3, 5], 'LPP-PLG': [2, 5], 'LPN-MBT': [1, 3, 5], 'LPL-LLG': [1, 2, 3, 4, 5], 'LPL-LHT': [1, 4, 5], 'LPL-TJR': [1, 2, 3, 5], 'LPL-BYA': [1, 3, 4, 5], 'LPL-SKY': [1, 4, 5], 'LPL-MEN': [1, 3, 5], 'LPN-BYA': [3, 5], 'LPL-KAG': [1, 2, 3, 5], 'LPL-MTP': [1, 2, 5], 'LPL-MDA': [1, 5], 'LPL-ELW': [1, 4, 5], 'LPL-SRW': [1, 4, 5], 'LPL-PGA': [1, 4, 5], 'RTN-PLG': [3, 5], 'RTN-BTR': [3, 5], 'RTN-PBM': [5] };
  const HARGA = { 1: 6500, 2: 38000, 3: 26000, 4: 4000, 5: 14000 };
  for (const period of ['2026-09', '2026-10']) {
    UPT.forEach((u, ui) => {
      if (period === '2026-10' && [14, 19].includes(ui)) return;            // belum lapor
      if (period === '2026-10' && ui === 17) { status.push(['pangan', period, ui + 1, 'nihil']); return; } // NIHIL
      status.push(['pangan', period, ui + 1, 'ada']);
      const scale = between(0.5, 1.6) * (u.kapasitas / 400) ** 0.5;
      BID_UPT[u.kode].forEach((b) => {
        const kg = Math.round(between(300, 3500) * scale);
        const omzet = Math.round((kg * HARGA[b] * between(0.6, 0.95)) / 1000) * 1000;
        const wbp = int(4, Math.min(30, 6 + u.kapasitas / 60));
        pangan.push([period, ui + 1, b, kg, omzet, wbp, Math.round((wbp * between(380000, 760000)) / 1000) * 1000]);
      });
    });
    meta.push(['pangan', period, 'Data contoh — ganti dengan laporan UPT', null, 1]);
  }
  st.push(...inserts('pangan_data', ['period', 'upt_id', 'bidang_id', 'hasil_kg', 'omzet', 'wbp', 'upah'], pangan, 400));

  // ---------------- UMKM (contoh): Mei–Okt 2026 ----------------
  const umkm = [];
  const months = ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'];
  const active = UPT.map((u, i) => (i % 3 === 2 ? null : { k: [1, 2, 3, 4, 5, 6][i % 6], base: between(0.4, 2.2) })).map((x, i) => (i >= 16 ? null : x));
  months.forEach((m) => {
    UPT.forEach((u, ui) => {
      if (m === '2026-08') { if (ui < 12) status.push(['umkm', m, ui + 1, 'nihil']); return; } // gerai tutup: Agustus NIHIL
      const a = active[ui];
      if (!a) { if (ui < 16) status.push(['umkm', m, ui + 1, 'nihil']); return; }
      status.push(['umkm', m, ui + 1, 'ada']);
      const ks = [a.k, ((a.k + 1) % 6) + 1];
      ks.forEach((k) => pick([1, 2]) && PRODUK[k].slice(0, 2).forEach((p) => {
        const terjual = Math.round(between(8, 70) * a.base);
        const omzet = Math.round((terjual * between(12000, 55000)) / 1000) * 1000;
        umkm.push([m, ui + 1, k, p, terjual, omzet, int(2, 30)]);
      }));
    });
  });
  const seenU = new Set();
  const umkmU = umkm.filter((r) => { const k = `${r[0]}|${r[1]}|${r[3]}`; if (seenU.has(k)) return false; seenU.add(k); return true; });
  st.push(...inserts('umkm_sales', ['bulan', 'upt_id', 'kluster_id', 'produk', 'terjual', 'omzet', 'sisa_stok'], umkmU, 400));
  meta.push(['umkm', '2026', 'Data contoh — ganti dengan rekap nota gerai', null, 1]);

  // ---------------- TINDAK PIDANA (RIIL, 9 Nov 2026) ----------------
  const pid = [];
  REAL.days[LAST_DAY].forEach((r) => {
    const ui = UPT.findIndex((u) => u.kode === r.kode), k = r.detail.kasus;
    status.push(['pidana', LAST_DAY, ui + 1, 'ada']);
    pid.push([LAST_DAY, ui + 1, r.napi + r.tahanan, k.bandar, k.pengedar, k.pengguna, k.teroris, k.tipikor, k.trafficking, k.money_laundry, k.illegal_logging, k.illegal_fishing, 0, k.pembunuhan, k.pencurian, k.penggelapan, k.uupa, k.lain, r.overstaying ?? null, r.napi].map((v) => (typeof v === 'number' ? Math.round(v) : v)));
  });
  st.push(...inserts('pidana_data', ['tanggal', 'upt_id', 'total_penghuni', 'bandar', 'pengedar', 'pengguna', 'teroris', 'tipikor', 'trafficking', 'money_laundering', 'illegal_logging', 'illegal_fishing', 'pidsus_lain', 'pembunuhan', 'pencurian', 'penggelapan', 'uupa', 'pidum_lain', 'overstaying', 'jumlah_narapidana'], pid));
  meta.push(['pidana', LAST_DAY, 'Papan Kontrol Harian Kanwil', 'Narapidana + Tahanan', 0]);

  // ---------------- PENDIDIKAN (contoh; total WBP dari data riil) ----------------
  const pend = [];
  const PROG = ['berjalan', 'berjalan', 'berjalan', 'berjalan', 'berjalan', 'berjalan', 'proses', 'proses', 'menunggu', 'menunggu', 'belum_ada'];
  REAL.days[LAST_DAY].forEach((r, i) => {
    const ui = UPT.findIndex((u) => u.kode === r.kode);
    if (ui === 19) return; // belum lapor
    status.push(['pendidikan', LAST_DAY, ui + 1, 'ada']);
    const total = r.napi + r.tahanan;
    const w = [0.05, 0.1, 0.3, 0.25, 0.2, 0.01, 0.03].map((x) => x * between(0.7, 1.2));
    const lv = w.map((x) => Math.floor(x * total * 0.9));
    const prog = PROG[i % PROG.length];
    const on = prog === 'berjalan';
    const pk = on ? [int(5, 40), int(5, 45), int(5, 50)].map((x) => Math.min(x, Math.floor(total / 10))) : [0, 0, 0];
    const lu = on ? pk.map((x) => int(0, x * 3)) : [0, 0, 0];
    const mulai = on ? `${pick([2019, 2020, 2021, 2022, 2023, 2024])}-0${int(1, 9)}-1${int(0, 9)}` : null;
    pend.push([LAST_DAY, ui + 1, r.napi, r.tahanan, ...lv, ...pk, ...lu, prog, mulai, on ? pick(['PKBM Harapan Bangsa', 'PKBM Mandiri', 'SKB Kota', 'PKBM Cahaya Ilmu']) : null]);
  });
  st.push(...inserts('pendidikan_data', ['tanggal', 'upt_id', 'napi', 'tahanan', 'buta_huruf', 'tidak_tamat_sd', 'sd', 'smp', 'sma', 'd3', 's1', 'paket_a', 'paket_b', 'paket_c', 'lulus_a', 'lulus_b', 'lulus_c', 'status_program', 'mulai_kerjasama', 'mitra'], pend));
  meta.push(['pendidikan', LAST_DAY, 'Data contoh — ganti dengan laporan UPT', null, 1]);

  st.push(...inserts('report_status', ['module', 'period_key', 'upt_id', 'status'], status, 500));
  st.push(...inserts('dataset_meta', ['module', 'period_key', 'sumber', 'cakupan', 'is_sample'], meta));

  // ---------------- AGENDA (contoh, relatif terhadap hari seed) ----------------
  const mon = mondayOf(today);
  const A = (d, a, b, k, kat, lok, pic, poin = null) => [addDays(today, d), a, b, k, kat, lok, pic, poin];
  const wk = (n) => addDays(mon, n);
  const ag = [
    A(0, '08:00', '08:30', 'Apel Pagi Pimpinan', 'Lainnya', 'Lapangan Kanwil', 'Subbag Umum'),
    A(0, '09:00', '11:00', 'Rapat Koordinasi Kepala UPT', 'Rapat', 'Ruang Rapat Utama', 'Kabid Pembinaan', '1. Capaian ketahanan pangan Oktober\n2. Penjualan gerai UMKM Lounge Imigrasi\n3. Kerja sama Paket A/B/C\n4. Tindak lanjut hunian narkotika'),
    A(0, '13:30', '15:00', 'Monev Pembinaan Kemandirian', 'Monev-Audit', 'Zoom Meeting', 'Kabid Binapi'),
    A(0, '15:30', '16:30', 'Penerimaan Kunjungan Mitra PKBM', 'Kunjungan', 'Ruang Tamu Kakanwil', 'Kasubbid Pendidikan'),
    A(0, '19:00', '20:00', 'Pembinaan Rohani Pegawai', 'Pembinaan', 'Masjid Kanwil', 'Subbag Kepegawaian'),
    A(1, '09:00', '12:00', 'Audit Kinerja Itjen', 'Monev-Audit', 'Lapas Kelas I Palembang', 'Inspektur Wilayah'),
    A(2, '10:00', '11:30', 'Penandatanganan PKS Pendidikan', 'Rapat', 'Aula Kanwil', 'Kasubbid Pendidikan'),
    A(3, '08:30', '10:00', 'Kunjungan Kerja Dirjen Pemasyarakatan', 'Kunjungan', 'Lapas Narkotika Muara Beliti', 'Kakanwil'),
    A(5, '09:00', '10:00', 'Bimtek Pelaporan Data Satker', 'Pembinaan', 'Daring: meet.google.com/abc-defg', 'Operator Data'),
    A(8, '09:00', '11:00', 'Rapat Evaluasi Bulanan', 'Rapat', 'Ruang Rapat Utama', 'Sekretaris'),
  ].map((r) => r);
  void wk;
  st.push(...inserts('agenda', ['tanggal', 'jam_mulai', 'jam_selesai', 'kegiatan', 'kategori', 'lokasi', 'pic', 'poin_pembahasan'], ag));

  st.push(...inserts('settings', ['setting_key', 'setting_value'], [['tv.config', JSON.stringify({
    kanwil_nama: 'Kanwil Ditjenpas Sumatera Selatan', timezone: 'Asia/Jakarta', auto_rotate: true, default_duration: 30, top_n: 3,
    running_text: 'Selamat datang di Rapat Koordinasi Kanwil — mohon HP dalam mode senyap.',
    slides: ['pangan', 'umkm', 'pidana', 'pendidikan', 'agenda'].map((key) => ({ key, enabled: true, duration: null })),
  })]]));
  st.push(...inserts('audit_logs', ['user_id', 'username', 'action', 'module', 'ref_type', 'ref_id', 'after_json'], [[1, 'admin', 'create', 'seed', 'system', 'seed', JSON.stringify({ note: '20 UPT & data Tindak Pidana (riil); Pangan, UMKM, Pendidikan, Agenda (contoh)' })]]));
  return st;
}
