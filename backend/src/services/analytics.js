// Seluruh perhitungan dashboard (total, persen, ranking, insight) ada DI SINI.
// Frontend hanya menampilkan — tidak menghitung ulang.
import { pool } from '../db.js';
import { idn, pct, r1, monthLabel, monthShort, dateLong, dateMed } from './fmt.js';
import { nowIn, addDays, mondayOf } from '../utils.js';

const z = (v) => Number(v) || 0;
const nm = (u) => u.nama_singkat || u.nama;
const sum = (arr, f) => arr.reduce((a, x) => a + z(f(x)), 0);
const keyOf = (u) => ({ id: u.id, kode: u.kode, nama: nm(u), nama_lengkap: u.nama, jenis: u.jenis, istilah: u.jenis === 'LPKA' ? 'Anak Binaan' : 'Warga Binaan' });

export const PIDANA_NARKOTIKA = ['bandar', 'pengedar', 'pengguna'];
export const PIDANA_PIDSUS_LAIN = ['teroris', 'tipikor', 'trafficking', 'money_laundering', 'illegal_logging', 'illegal_fishing', 'pidsus_lain'];
export const PIDANA_PIDUM = ['pembunuhan', 'pencurian', 'penggelapan', 'uupa', 'pelecehan_seksual', 'penipuan', 'penganiayaan', 'perampokan', 'pidum_lain'];
export const PIDANA_FIELDS = [...PIDANA_NARKOTIKA, ...PIDANA_PIDSUS_LAIN, ...PIDANA_PIDUM];
export const PENDIDIKAN_LEVELS = ['buta_huruf', 'tidak_tamat_sd', 'sd', 'smp', 'sma', 'd3', 's1'];

// ------------------------------- dasar -------------------------------
export async function getUpts() {
  const [rows] = await pool.query('SELECT id,kode,nama,nama_singkat,jenis,kota FROM master_upt WHERE is_active=1 ORDER BY id');
  return rows;
}

/** Kunci periode yang punya data (terbaru dulu). UMKM = tahun. */
export async function listPeriods(module) {
  const [rows] = module === 'umkm'
    ? await pool.query("SELECT LEFT(period_key,4) k, MAX(updated_at) u FROM report_status WHERE module='umkm' GROUP BY LEFT(period_key,4) ORDER BY k DESC")
    : await pool.query('SELECT period_key k, MAX(updated_at) u FROM report_status WHERE module=? GROUP BY period_key ORDER BY k DESC', [module]);
  return rows.map((r) => ({ key: r.k, updated_at: r.u }));
}

/** Periode yang tayang: yang dipasang admin (pinned) atau, bila tidak ada, yang terbaru. */
export async function resolvePeriod(module, wanted) {
  const list = await listPeriods(module);
  const keys = list.map((p) => p.key);
  let pinned = null;
  if (wanted === undefined) {
    const [[row]] = await pool.query('SELECT setting_value v FROM settings WHERE setting_key=?', [`active.${module}`]);
    if (row?.v && keys.includes(row.v)) pinned = row.v;
  } else if (wanted && keys.includes(wanted)) pinned = wanted;
  return { list, key: pinned || keys[0] || null, pinned: !!pinned };
}

export async function getMeta(module, key) {
  const [[m]] = await pool.query('SELECT sumber,cakupan,catatan,is_sample,updated_at FROM dataset_meta WHERE module=? AND period_key=?', [module, key]);
  return m
    ? { sumber: m.sumber, cakupan: m.cakupan, catatan: m.catatan, is_sample: !!m.is_sample, updated_at: m.updated_at }
    : { sumber: null, cakupan: null, catatan: null, is_sample: false, updated_at: null };
}

/** status per satker: 'ada' | 'nihil' | 'belum' (tidak ada baris = belum lapor) */
function coverage(upts, statusMap) {
  const list = upts.map((u) => ({ ...keyOf(u), status: statusMap.get(u.id) || 'belum' }));
  const c = { total: upts.length, ada: 0, nihil: 0, belum: 0 };
  list.forEach((x) => { c[x.status] += 1; });
  c.lapor = c.ada + c.nihil;
  return { ...c, list };
}
const statusMapOf = (rows) => new Map(rows.map((r) => [r.upt_id, r.status]));
const emptyPayload = (module, upts, periods) => ({ module, empty: true, periods: periods.map((p) => p.key), total_upt: upts.length });

// ------------------------------ 1. PANGAN ------------------------------
export async function buildPangan(wanted) {
  const upts = await getUpts();
  const { list, key, pinned } = await resolvePeriod('pangan', wanted);
  if (!key) return emptyPayload('pangan', upts, list);
  const [bidang] = await pool.query('SELECT id,kode,nama FROM master_bidang ORDER BY urutan,id');
  const [st] = await pool.query("SELECT upt_id,status FROM report_status WHERE module='pangan' AND period_key=?", [key]);
  const [rows] = await pool.query('SELECT upt_id,bidang_id,hasil_kg,omzet,wbp,upah FROM pangan_data WHERE period=?', [key]);
  const cov = coverage(upts, statusMapOf(st));
  const meta = await getMeta('pangan', key);

  const bidangOut = bidang.map((b) => {
    const rs = rows.filter((r) => r.bidang_id === b.id);
    return { id: b.id, nama: b.nama, hasil_kg: sum(rs, (r) => r.hasil_kg), omzet: sum(rs, (r) => r.omzet), wbp: sum(rs, (r) => r.wbp), upah: sum(rs, (r) => r.upah), upt_aktif: new Set(rs.map((r) => r.upt_id)).size };
  });
  const tableRows = cov.list.map((u) => {
    const cells = {};
    bidang.forEach((b) => {
      const r = rows.find((x) => x.upt_id === u.id && x.bidang_id === b.id);
      cells[b.id] = r ? { hasil_kg: r.hasil_kg, omzet: r.omzet } : null;
    });
    return { upt_id: u.id, nama: u.nama, status: u.status, cells };
  });
  const tableTotal = Object.fromEntries(bidangOut.map((b) => [b.id, { hasil_kg: b.hasil_kg, omzet: b.omzet }]));
  return {
    module: 'pangan', key, period_label: monthLabel(key), pinned, periods: list.map((p) => p.key), meta,
    total_upt: upts.length, coverage: { total: cov.total, ada: cov.ada, nihil: cov.nihil, belum: cov.belum, lapor: cov.lapor },
    totals: { hasil_kg: sum(rows, (r) => r.hasil_kg), omzet: sum(rows, (r) => r.omzet), wbp: sum(rows, (r) => r.wbp), upah: sum(rows, (r) => r.upah) },
    bidang: bidangOut, bidang_cols: bidang.map((b) => ({ id: b.id, nama: b.nama })), rows: tableRows, table_total: tableTotal,
    pelaku: 'Narapidana / Anak Binaan',
  };
}

// ------------------------------- 2. UMKM -------------------------------
function monthRange(a, b) {
  const out = [];
  let y = Number(a.slice(0, 4)), m = Number(a.slice(5, 7));
  const ey = Number(b.slice(0, 4)), em = Number(b.slice(5, 7));
  while (y < ey || (y === ey && m <= em)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m += 1; if (m > 12) { m = 1; y += 1; } }
  return out;
}

export async function buildUmkm(wanted) {
  const upts = await getUpts();
  const { list, key: year, pinned } = await resolvePeriod('umkm', wanted);
  if (!year) return emptyPayload('umkm', upts, list);
  const like = `${year}-%`;
  const [st] = await pool.query("SELECT upt_id, period_key bulan, status FROM report_status WHERE module='umkm' AND period_key LIKE ?", [like]);
  const [sales] = await pool.query(
    `SELECT s.bulan,s.upt_id,s.produk,s.terjual,s.omzet,s.sisa_stok,k.nama kluster FROM umkm_sales s JOIN master_kluster k ON k.id=s.kluster_id WHERE s.bulan LIKE ?`, [like]);
  const meta = await getMeta('umkm', year);

  const months = [...new Set(st.map((x) => x.bulan))].sort();
  const range = months.length ? monthRange(months[0], months[months.length - 1]) : [];
  const total = sum(sales, (s) => s.omzet), terjual = sum(sales, (s) => s.terjual);

  // Status tahunan mengikuti laporan bulanan, termasuk laporan stok tanpa penjualan.
  const perUpt = upts.map((u) => {
    const ss = st.filter((x) => x.upt_id === u.id), rs = sales.filter((x) => x.upt_id === u.id);
    const omzet = sum(rs, (r) => r.omzet);
    const status = ss.some((x) => x.status === 'ada') ? 'ada' : ss.length ? 'nihil' : 'belum';
    return { ...keyOf(u), omzet, terjual: sum(rs, (r) => r.terjual), status, bulan_lapor: ss.length, bulan_nihil: ss.filter((x) => x.status === 'nihil').length };
  });
  const satAda = perUpt.filter((x) => x.status === 'ada'), satNihil = perUpt.filter((x) => x.status === 'nihil'), satBelum = perUpt.filter((x) => x.status === 'belum');
  const bars = [...perUpt].sort((a, b) => b.omzet - a.omzet || (a.status === 'belum') - (b.status === 'belum') || a.nama.localeCompare(b.nama));

  const trend = range.map((m) => {
    const ss = st.filter((x) => x.bulan === m), rs = sales.filter((x) => x.bulan === m);
    const omzet = sum(rs, (r) => r.omzet);
    return { bulan: m, label: monthShort(m), omzet, terjual: sum(rs, (r) => r.terjual), satker_ada: new Set(rs.filter((r) => z(r.omzet) > 0).map((r) => r.upt_id)).size, lapor: ss.length, nihil: ss.length > 0 && ss.every((x) => x.status === 'nihil'), kosong: ss.length === 0 };
  });

  const klMap = new Map();
  sales.forEach((s) => {
    const k = klMap.get(s.kluster) || { nama: s.kluster, omzet: 0, terjual: 0, upt: new Set() };
    k.omzet += z(s.omzet); k.terjual += z(s.terjual); if (z(s.omzet) > 0) k.upt.add(s.upt_id);
    klMap.set(s.kluster, k);
  });
  const kluster = [...klMap.values()].map((k) => ({ nama: k.nama, omzet: k.omzet, terjual: k.terjual, satker: k.upt.size, share: pct(k.omzet, total) })).sort((a, b) => b.omzet - a.omzet);

  const prod = new Map();
  sales.forEach((s) => { const p = prod.get(s.produk) || { produk: s.produk, kluster: s.kluster, terjual: 0, omzet: 0 }; p.terjual += z(s.terjual); p.omzet += z(s.omzet); prod.set(s.produk, p); });
  const topProduk = [...prod.values()].sort((a, b) => b.terjual - a.terjual)[0] || null;
  const top = bars[0] && bars[0].omzet > 0 ? bars[0] : null;
  const withStock = sales.filter((s) => s.sisa_stok !== null);
  const sold = sum(withStock, (s) => s.terjual), left = sum(withStock, (s) => s.sisa_stok);

  return {
    module: 'umkm', key: year, pinned, periods: list.map((p) => p.key), meta, total_upt: upts.length,
    period_label: range.length ? (range.length === 1 ? monthLabel(range[0]) : `${monthShort(range[0])} – ${monthShort(range[range.length - 1])} ${range[range.length - 1].slice(0, 4)}`) : year,
    kpi: { omzet: total, terjual, satker_ada: satAda.length, satker_ada_pct: pct(satAda.length, upts.length), satker_rp0: satNihil.length + satBelum.length, rp0_nihil: satNihil.length, rp0_belum: satBelum.length },
    compliance: { sudah: satAda.length, nihil: satNihil.length, belum: satBelum.length },
    sell_through: withStock.length ? pct(sold, sold + left) : null,
    products: sales.map((s) => ({
      bulan: s.bulan, produk: s.produk, terjual: s.terjual, sisa_stok: s.sisa_stok,
      upt: perUpt.find((u) => u.id === s.upt_id)?.nama || '—',
    })).sort((a, b) => b.bulan.localeCompare(a.bulan) || a.produk.localeCompare(b.produk, 'id') || a.upt.localeCompare(b.upt, 'id')),
    bars, trend, trend_satker: satAda.length, kluster,
    insight: {
      top: top ? { nama: top.nama, omzet: top.omzet, share: pct(top.omzet, total) } : null,
      produk: topProduk ? { produk: topProduk.produk, terjual: topProduk.terjual, kluster: topProduk.kluster } : null,
      pendampingan: [...satNihil, ...satBelum].map((x) => ({ nama: x.nama, status: x.status })),
    },
  };
}

// --------------------------- 3. TINDAK PIDANA ---------------------------
export function calcPidana(r) {
  const narkotika = sum(PIDANA_NARKOTIKA, (k) => r[k]);
  const pidsusLain = sum(PIDANA_PIDSUS_LAIN, (k) => r[k]);
  const pidsus = narkotika + pidsusLain;
  const pidum = sum(PIDANA_PIDUM, (k) => r[k]);
  const total = z(r.total_penghuni);
  return { narkotika, pidsusLain, pidsus, pidum, total, belum: Math.max(0, total - pidsus - pidum) };
}

export async function buildPidana(wanted, topN = 3) {
  const upts = await getUpts();
  const { list, key, pinned } = await resolvePeriod('pidana', wanted);
  if (!key) return emptyPayload('pidana', upts, list);
  const [st] = await pool.query("SELECT upt_id,status FROM report_status WHERE module='pidana' AND period_key=?", [key]);
  const [rows] = await pool.query('SELECT * FROM pidana_data WHERE tanggal=?', [key]);
  const cov = coverage(upts, statusMapOf(st));
  const meta = await getMeta('pidana', key);
  const uptById = new Map(upts.map((u) => [u.id, u]));
  const per = rows.map((r) => ({ ...keyOf(uptById.get(r.upt_id)), raw: r, ...calcPidana(r) }));

  const T = (f) => sum(per, f);
  const total = T((x) => x.total), narkotika = T((x) => x.narkotika), pidsus = T((x) => x.pidsus), pidum = T((x) => x.pidum), belum = T((x) => x.belum);
  const nonNark = pidsus - narkotika;
  const rawSum = (k) => sum(per, (x) => x.raw[k]);
  const measured = (field) => {
    const count = per.filter(({ raw }) => raw[field] != null).length;
    return { value: count ? rawSum(field) : null, partial: count > 0 && count < per.length };
  };
  const lainnyaPidsus = rawSum('teroris') + rawSum('illegal_logging') + rawSum('pidsus_lain');
  const topBy = (f) => per.map((x) => ({ nama: x.nama, value: f(x) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, topN);
  const topNark = topBy((x) => x.narkotika);

  const notes = [
    `Persentase dihitung terhadap total penghuni (${idn(total)} orang)`,
    'Narkotika adalah bagian dari Pidana Khusus — tidak dijumlah dua kali',
    ...(belum > 0 ? [`Belum terklasifikasi: ${idn(belum)} orang (${idn(pct(belum, total), 1)}%)`] : []),
  ];
  return {
    module: 'pidana', key, period_label: dateLong(key), pinned, periods: list.map((p) => p.key), meta, total_upt: upts.length,
    coverage: { total: cov.total, ada: cov.ada, nihil: cov.nihil, belum: cov.belum, lapor: cov.lapor },
    kpi: { jumlah_narapidana: measured('jumlah_narapidana'), overstaying: measured('overstaying'), total, pidsus, pidum, narkotika, narkotika_pct: pct(narkotika, total), belum, pidsus_pct: pct(pidsus, total), pidum_pct: pct(pidum, total) },
    komposisi: [
      { key: 'narkotika', label: 'Narkotika', value: narkotika },
      { key: 'pidsus_non', label: 'Pidsus non-narkotika', value: nonNark },
      { key: 'pidum', label: 'Pidana umum', value: pidum },
      { key: 'belum', label: 'Belum terklasifikasi', value: belum },
    ].map((s) => ({ ...s, pct: pct(s.value, total) })),
    narkotika_rinci: [{ label: 'Pengedar', value: rawSum('pengedar') }, { label: 'Bandar', value: rawSum('bandar') }, { label: 'Pengguna', value: rawSum('pengguna') }],
    pidsus_non: [
      { label: 'Tipikor', value: rawSum('tipikor') }, { label: 'Illegal fishing', value: rawSum('illegal_fishing') },
      { label: 'Trafficking', value: rawSum('trafficking') }, { label: 'Money laundering', value: rawSum('money_laundering') },
      { label: 'Lainnya', value: lainnyaPidsus },
    ],
    case_totals: Object.fromEntries(PIDANA_FIELDS.map((k) => [k, per.some((x) => x.raw[k] != null) ? rawSum(k) : null])),
    case_rows: per.map((x) => ({
      nama: x.nama, id: x.id, belum: x.belum, overstaying: x.raw.overstaying ?? null,
      ...Object.fromEntries(PIDANA_FIELDS.map((k) => [k, x.raw[k] ?? null])),
    })),
    per_satker: [...per].sort((a, b) => b.pidsus + b.pidum - (a.pidsus + a.pidum)).map((x) => ({ nama: x.nama, pidsus: x.pidsus, pidum: x.pidum, belum: x.belum, total: x.total })),
    top: { narkotika: topNark, pencurian: topBy((x) => z(x.raw.pencurian)), pembunuhan: topBy((x) => z(x.raw.pembunuhan)), n: topN },
    status_satker: { nihil: cov.list.filter((x) => x.status === 'nihil').map((x) => x.nama), belum: cov.list.filter((x) => x.status === 'belum').map((x) => x.nama) },
    cakupan: meta.cakupan || 'Narapidana + Tahanan', notes,
    insight_nark: topNark[0] ? `${topNark[0].nama} terbanyak (${idn(topNark[0].value)} orang)` : null,
  };
}

// ----------------------------- 4. PENDIDIKAN -----------------------------
const LEVEL_LABEL = { buta_huruf: 'Buta huruf', tidak_tamat_sd: 'Tidak tamat SD', sd: 'SD', smp: 'SMP', sma: 'SMA', d3: 'D3', s1: 'S1' };

export async function buildPendidikan(wanted) {
  const upts = await getUpts();
  const { list, key, pinned } = await resolvePeriod('pendidikan', wanted);
  if (!key) return emptyPayload('pendidikan', upts, list);
  const [st] = await pool.query("SELECT upt_id,status FROM report_status WHERE module='pendidikan' AND period_key=?", [key]);
  const [rows] = await pool.query('SELECT * FROM pendidikan_data WHERE tanggal=?', [key]);
  const cov = coverage(upts, statusMapOf(st));
  const meta = await getMeta('pendidikan', key);
  const uptById = new Map(upts.map((u) => [u.id, u]));
  const per = rows.map((r) => {
    const u = keyOf(uptById.get(r.upt_id));
    return { ...u, raw: r, wbp: z(r.napi) + z(r.tahanan), peserta_a: z(r.paket_a), peserta_b: z(r.paket_b), peserta_c: z(r.paket_c), lulus: z(r.lulus_a) + z(r.lulus_b) + z(r.lulus_c) };
  });
  per.forEach((x) => { x.peserta = x.peserta_a + x.peserta_b + x.peserta_c; });

  const wbp = sum(per, (x) => x.wbp), napi = sum(per, (x) => x.raw.napi), tahanan = sum(per, (x) => x.raw.tahanan);
  const lv = Object.fromEntries(PENDIDIKAN_LEVELS.map((k) => [k, sum(per, (x) => x.raw[k])]));
  const terdata = sum(PENDIDIKAN_LEVELS, (k) => lv[k]);
  const belumTerdata = Math.max(0, wbp - terdata);
  const levels = [...PENDIDIKAN_LEVELS.map((k) => ({ label: LEVEL_LABEL[k], value: lv[k] })), { label: 'Belum terdata', value: belumTerdata, muted: true }].map((x) => ({ ...x, pct: pct(x.value, wbp) }));
  const pA = sum(per, (x) => x.peserta_a), pB = sum(per, (x) => x.peserta_b), pC = sum(per, (x) => x.peserta_c), peserta = pA + pB + pC;
  const lulus = sum(per, (x) => x.lulus);

  const grp = { berjalan: [], proses: [], menunggu: [], belum_ada: [], belum_lapor: [] };
  const rowByUpt = new Map(per.map((x) => [x.id, x]));
  cov.list.forEach((u) => {
    const r = rowByUpt.get(u.id);
    if (!r) grp.belum_lapor.push(u.nama);
    else grp[r.raw.status_program]?.push(u.nama);
  });
  const sdBawah = lv.buta_huruf + lv.tidak_tamat_sd + lv.sd;
  const noKerjasama = grp.proses.length + grp.belum_ada.length;
  const tertua = per.filter((x) => x.raw.mulai_kerjasama).sort((a, b) => String(a.raw.mulai_kerjasama).localeCompare(String(b.raw.mulai_kerjasama)))[0] || null;
  const terbanyak = [...per].sort((a, b) => b.lulus - a.lulus)[0];
  const paketPer = per.filter((x) => x.peserta > 0).sort((a, b) => b.peserta - a.peserta);
  const lulusPer = per.filter((x) => x.lulus > 0).sort((a, b) => b.lulus - a.lulus);

  return {
    module: 'pendidikan', key, period_label: dateLong(key), pinned, periods: list.map((p) => p.key), meta, total_upt: upts.length,
    coverage: { total: cov.total, ada: cov.ada, nihil: cov.nihil, belum: cov.belum, lapor: cov.lapor },
    kpi: { wbp, napi, tahanan, peserta, paket_a: pA, paket_b: pB, paket_c: pC, lulus, satker_berjalan: grp.berjalan.length, buta_huruf: lv.buta_huruf },
    levels, belum_terdata: belumTerdata,
    paket_per_satker: paketPer.map((x) => ({ nama: x.nama, a: x.peserta_a, b: x.peserta_b, c: x.peserta_c, total: x.peserta, anak: x.istilah === 'Anak Binaan' })),
    paket_tanpa_peserta: per.length - paketPer.length,
    program: grp,
    lulusan: lulusPer.map((x) => ({ nama: x.nama, lulus: x.lulus, peserta: x.peserta, rasio: x.peserta > 0 ? pct(x.lulus, x.peserta) : null })),
    insights: [
      { value: `${idn(pct(sdBawah, wbp), 1)}%`, text: 'WBP berpendidikan SD ke bawah' },
      { value: `${idn(pct(peserta, wbp), 1)}%`, text: 'Partisipasi Paket A/B/C dari total WBP' },
      { value: idn(noKerjasama), text: 'satker belum memiliki kerja sama pendidikan', sub: grp.belum_lapor.length ? `+${grp.belum_lapor.length} satker belum lapor` : null },
      { value: tertua ? tertua.nama : '-', text: tertua ? `kerja sama terlama (sejak ${String(tertua.raw.mulai_kerjasama).slice(0, 4)})` : 'kerja sama terlama', sub: terbanyak && terbanyak.lulus > 0 ? `Lulusan terbanyak: ${terbanyak.nama} (${idn(terbanyak.lulus)})` : null },
    ],
  };
}

// -------------------------------- 5. AGENDA --------------------------------
export function agendaStatus(a, now) {
  if (a.dibatalkan) return 'Dibatalkan';
  const n = `${now.date} ${now.time}`;
  if (n < `${a.tanggal} ${a.jam_mulai}`) return 'Terjadwal';
  return n < `${a.tanggal} ${a.jam_selesai}` ? 'Berlangsung' : 'Selesai';
}
export const mapAgenda = (a) => ({ id: a.id, tanggal: String(a.tanggal).slice(0, 10), jam_mulai: a.jam_mulai, jam_selesai: a.jam_selesai, kegiatan: a.kegiatan, kategori: a.kategori, lokasi: a.lokasi, pic: a.pic, poin_pembahasan: a.poin_pembahasan, penting: !!a.penting, dibatalkan: !!a.dibatalkan });

export async function buildAgenda(cfg) {
  const now = nowIn(cfg.timezone);
  const monday = mondayOf(now.date);
  const [rows] = await pool.query('SELECT * FROM agenda WHERE tanggal>=? AND tanggal<=? ORDER BY tanggal, jam_mulai, id', [monday, addDays(now.date, 60)]);
  return {
    module: 'agenda', timezone: cfg.timezone, today: now.date, now: now.time, week_start: monday,
    items: rows.map((a) => ({ ...mapAgenda(a), status: agendaStatus(mapAgenda(a), now) })),
    running_text: cfg.running_text || '',
  };
}

// ------------------------------ ringkasan admin ------------------------------
export async function moduleSummary(module, cfg) {
  const upts = await getUpts();
  if (module === 'agenda') {
    const now = nowIn(cfg.timezone);
    const [[c]] = await pool.query("SELECT COUNT(*) n, SUM(tanggal=?) hari_ini, SUM(tanggal>?) mendatang FROM agenda WHERE tanggal>=? AND dibatalkan=0", [now.date, now.date, now.date]);
    return { module, hari_ini: Number(c.hari_ini) || 0, mendatang: Number(c.mendatang) || 0 };
  }
  const { list, key, pinned } = await resolvePeriod(module);
  if (!key) return { module, empty: true, total_upt: upts.length, periods: 0 };
  const [st] = module === 'umkm'
    ? await pool.query("SELECT upt_id, status FROM report_status WHERE module='umkm' AND period_key LIKE ?", [`${key}-%`])
    : await pool.query('SELECT upt_id,status FROM report_status WHERE module=? AND period_key=?', [module, key]);
  const best = new Map();
  st.forEach((r) => { if (best.get(r.upt_id) !== 'ada') best.set(r.upt_id, r.status); });
  const c = coverage(upts, best);
  const meta = await getMeta(module, key);
  return { module, key, pinned, periods: list.length, total_upt: upts.length, ada: c.ada, nihil: c.nihil, belum: c.belum, belum_list: c.list.filter((x) => x.status === 'belum').map((x) => x.nama), meta, updated_at: list[0]?.updated_at || null };
}

export { dateMed };
