import ExcelJS from 'exceljs';
import { pool } from '../db.js';

// Kolom TETAP tiap template: [key, judul kolom, lebar, opsional?]
const C = (key, header, width, optional = false) => ({ key, header, width, optional });
const PID_COLS = [
  ['bandar', 'Bandar Narkotika'], ['pengedar', 'Pengedar Narkotika'], ['pengguna', 'Pengguna Narkotika'], ['teroris', 'Terorisme'], ['tipikor', 'Tipikor'],
  ['trafficking', 'Trafficking'], ['money_laundering', 'Money Laundering'], ['illegal_logging', 'Illegal Logging'], ['illegal_fishing', 'Illegal Fishing'], ['pidsus_lain', 'Pidsus Lainnya'],
  ['pembunuhan', 'Pembunuhan'], ['pencurian', 'Pencurian'], ['penggelapan', 'Penggelapan'], ['uupa', 'UU Perlindungan Anak'], ['pelecehan_seksual', 'Pelecehan Seksual'], ['penipuan', 'Penipuan'], ['penganiayaan', 'Penganiayaan'], ['perampokan', 'Perampokan'], ['pidum_lain', 'Rekap lama tanpa rincian'],
];

export const SPECS = {
  pangan: {
    file: 'template-pangan', title: 'PANGAN (pertanian, peternakan, perikanan, perkebunan, hortikultura)',
    cols: [C('periode', 'Periode', 11), C('kode_upt', 'Kode UPT', 13), C('nama_upt', 'Nama UPT', 34, true), C('status', 'Status', 12), C('bidang', 'Bidang', 16), C('hasil', 'Hasil Panen (kg)', 17), C('omzet', 'Omzet (Rp)', 18), C('wbp', 'WBP Bekerja (orang)', 19), C('upah', 'Upah WBP (Rp)', 18)],
    help: [
      'Satu baris = satu UPT pada satu bidang untuk satu periode (bulan).',
      'Periode: YYYY-MM, contoh 2026-10.',
      'Status: ADA = ada data · NIHIL = UPT melapor tetapi tidak ada kegiatan · kosong (tanpa angka) = BELUM LAPOR.',
      'Hasil Panen dalam kilogram. Omzet & Upah dalam rupiah penuh (angka saja, tanpa titik/“Rp”).',
      'Sel kosong tampil “-” di TV, angka 0 tampil “0”. Bidang yang tidak diisi tampil “-”.',
    ],
  },
  umkm: {
    file: 'template-umkm', title: 'UMKM — GERAI KARYA WARGA BINAAN (LOUNGE IMIGRASI)',
    cols: [C('bulan', 'Bulan', 11), C('kode_upt', 'Kode UPT', 13), C('nama_upt', 'Nama UPT', 34, true), C('status', 'Status', 12), C('kluster', 'Kluster Produk', 17), C('produk', 'Nama Produk', 26), C('terjual', 'Terjual (pcs)', 14), C('omzet', 'Omzet (Rp)', 18), C('sisa', 'Sisa Stok (pcs)', 15, true)],
    help: [
      'Satu baris = satu produk dari satu UPT pada satu bulan (sesuai nota penjualan).',
      'Bulan: YYYY-MM, contoh 2026-10. Periode rekap dan nota harus sama.',
      'Status: ADA = ada penjualan · NIHIL = gerai tidak ada penjualan bulan itu · kosong = BELUM LAPOR.',
      'Omzet WAJIB dalam rupiah penuh (bukan ribuan/juta). Contoh: 1500000, bukan 1500.',
      'Kluster: Makanan, Minuman, Kerajinan, Home Care, Peternakan, dst. (lihat sheet Ref_Kluster).',
      'Sisa Stok boleh dikosongkan; bila diisi dipakai untuk menghitung sell-through.',
    ],
  },
  pidana: {
    file: 'template-tindak-pidana', title: 'TINDAK PIDANA (jumlah penghuni menurut jenis perkara)',
    cols: [C('tanggal', 'Tanggal Data', 14), C('kode_upt', 'Kode UPT', 13), C('nama_upt', 'Nama UPT', 34, true), C('status', 'Status', 12), C('total', 'Total Penghuni', 15), C('jumlah_narapidana', 'Jumlah Narapidana', 20, true), C('overstaying', 'Overstaying', 15, true), ...PID_COLS.map(([k, h]) => C(k, h, 16, ['pelecehan_seksual', 'penipuan', 'penganiayaan', 'perampokan', 'pidum_lain'].includes(k)))],
    help: [
      'Satu baris = satu UPT pada satu tanggal. Tanggal: YYYY-MM-DD atau DD/MM/YYYY.',
      'Status: ADA · NIHIL (tidak ada penghuni/perkara) · kosong = BELUM LAPOR.',
      'Pidsus = Bandar+Pengedar+Pengguna+Terorisme+Tipikor+Trafficking+Money Laundering+Illegal Logging+Illegal Fishing+Pidsus Lainnya.',
      'Pidum = Pembunuhan+Pencurian+Penggelapan+UU Perlindungan Anak+Pidum Lainnya.',
      'Narkotika (Bandar+Pengedar+Pengguna) adalah BAGIAN dari Pidsus — jangan diisi dua kali.',
      'Total Penghuni dikurangi (Pidsus+Pidum) otomatis menjadi “belum terklasifikasi”. Jumlah klasifikasi tidak boleh melebihi total.',
      'Cakupan data (narapidana / tahanan / anak binaan) dipilih saat upload.',
    ],
  },
  pendidikan: {
    file: 'template-pendidikan', title: 'PENDIDIKAN WARGA BINAAN / ANAK BINAAN',
    cols: [C('tanggal', 'Tanggal Data', 14), C('kode_upt', 'Kode UPT', 13), C('nama_upt', 'Nama UPT', 34, true), C('status', 'Status', 12), C('napi', 'Jumlah Napi', 13), C('tahanan', 'Jumlah Tahanan', 15),
      C('buta_huruf', 'Buta Huruf', 12), C('tidak_tamat_sd', 'Tidak Tamat SD', 15), C('sd', 'SD', 8), C('smp', 'SMP', 8), C('sma', 'SMA', 8), C('d3', 'D3', 8), C('s1', 'S1', 8),
      C('paket_a', 'Peserta Paket A', 15), C('paket_b', 'Peserta Paket B', 15), C('paket_c', 'Peserta Paket C', 15),
      C('lulus_a', 'Lulus Paket A', 14), C('lulus_b', 'Lulus Paket B', 14), C('lulus_c', 'Lulus Paket C', 14),
      C('program', 'Status Program', 26), C('mulai', 'Tanggal Mulai Kerja Sama', 24), C('mitra', 'Mitra Penyelenggara', 28, true)],
    help: [
      'Satu baris = satu UPT pada satu tanggal data. Gunakan satu sheet “Data” (agar total antar bagian konsisten).',
      'Status: ADA · NIHIL · kosong = BELUM LAPOR.',
      'Jenjang pendidikan: jumlah WBP per jenjang. Selisih terhadap (Napi+Tahanan) tampil sebagai “belum terdata”. Jumlah jenjang tidak boleh melebihi total WBP.',
      'Peserta Paket = peserta aktif. Lulus Paket = jumlah lulusan sejak kerja sama dimulai (kumulatif).',
      'Status Program: Berjalan · Proses Kerja Sama · Menunggu Tahun Ajaran Baru · Belum Ada.',
      'Tanggal Mulai Kerja Sama: YYYY-MM-DD, DD/MM/YYYY, atau “9 November 2024”. Bila hanya tahun, ditulis 2024.',
      'Istilah: “Anak Binaan” khusus LPKA, “Warga Binaan” untuk UPT lainnya.',
    ],
  },
  agenda: {
    file: 'template-agenda', title: 'AGENDA KEGIATAN',
    cols: [C('tanggal', 'Tanggal', 14), C('mulai', 'Jam Mulai', 11), C('selesai', 'Jam Selesai', 12), C('kegiatan', 'Kegiatan', 40), C('kategori', 'Kategori', 15), C('lokasi', 'Lokasi / Link', 30), C('pic', 'PIC', 24), C('poin', 'Poin Pembahasan (opsional)', 44, true)],
    help: [
      'Satu baris = satu kegiatan. Tanggal: YYYY-MM-DD atau DD/MM/YYYY. Jam: 08:00 (24 jam).',
      'Kategori: Rapat · Kunjungan · Pembinaan · Monev-Audit · Lainnya.',
      'Lokasi boleh berupa tempat atau link rapat daring.',
      'Status (Terjadwal / Berlangsung / Selesai) dihitung otomatis dari jam; kegiatan yang sama (tanggal+jam+nama) tidak dimasukkan dua kali.',
      'Poin Pembahasan (opsional) ditampilkan di “Mode Rapat” saat kegiatan berlangsung. Pisahkan poin dengan baris baru.',
    ],
  },
};

const HEAD_STYLE = {
  font: { bold: true, color: { argb: 'FFFFFFFF' } },
  fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E2238' } },
  alignment: { vertical: 'middle', horizontal: 'center', wrapText: true },
};
function styleHeader(ws, cols) {
  ws.columns = cols.map((c) => ({ key: c.key, header: c.header, width: c.width }));
  const row = ws.getRow(1);
  row.height = 32;
  row.eachCell((c) => Object.assign(c, { style: HEAD_STYLE }));
  ws.views = [{ state: 'frozen', ySplit: 1, xSplit: 2 }];
}

async function refSheets(wb) {
  const [upt] = await pool.query('SELECT kode, nama, jenis, kota FROM master_upt WHERE is_active=1 ORDER BY id');
  const [bidang] = await pool.query('SELECT kode, nama FROM master_bidang ORDER BY urutan');
  const [kluster] = await pool.query('SELECT nama FROM master_kluster ORDER BY urutan, nama');
  const mk = (name, cols, rows) => { const ws = wb.addWorksheet(name); styleHeader(ws, cols); rows.forEach((r) => ws.addRow(r)); };
  mk('Ref_UPT', [C('kode', 'Kode UPT', 14), C('nama', 'Nama UPT', 42), C('jenis', 'Jenis', 18), C('kota', 'Kota', 18)], upt);
  mk('Ref_Bidang', [C('kode', 'Kode', 14), C('nama', 'Nama Bidang', 24)], bidang);
  mk('Ref_Kluster', [C('nama', 'Kluster Produk', 24)], kluster);
  return { upt, bidang, kluster };
}

/** variant: 'official' (Petunjuk+Data+Referensi) | 'empty' (Petunjuk+Data) | 'ref' (official + baris satker terisi) */
export async function buildTemplate(module, variant = 'official') {
  const spec = SPECS[module];
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Dashboard TV Kanwil';
  const info = wb.addWorksheet('Petunjuk');
  [`TEMPLATE IMPORT — ${spec.title}`, '', 'Jangan mengubah nama sheet “Data”, urutan, maupun nama kolom (baris 1).', ...spec.help.map((t, i) => `${i + 1}. ${t}`),
    '', 'Setelah upload, sistem menampilkan pratinjau. Data baru ditayangkan di TV setelah Anda menekan “Simpan”.']
    .forEach((t, i) => { const c = info.getCell(i + 1, 1); c.value = t; if (i === 0) c.font = { bold: true, size: 14 }; });
  info.getColumn(1).width = 140;

  const ws = wb.addWorksheet('Data');
  styleHeader(ws, spec.cols);
  const idx = (k) => spec.cols.findIndex((c) => c.key === k) + 1;
  const colL = (k) => ws.getColumn(idx(k)).letter;
  const today = new Date().toISOString().slice(0, 10);

  if (variant !== 'empty') {
    const { upt, bidang, kluster } = await refSheets(wb);
    const list = (k, ref) => { if (idx(k)) ws.dataValidations.add(`${colL(k)}2:${colL(k)}3000`, { type: 'list', allowBlank: true, formulae: [ref] }); };
    if (module !== 'agenda') {
      list('kode_upt', `Ref_UPT!$A$2:$A$${upt.length + 1}`);
      list('status', '"ADA,NIHIL"');
    }
    if (module === 'pangan') list('bidang', `Ref_Bidang!$B$2:$B$${bidang.length + 1}`);
    if (module === 'umkm') list('kluster', `Ref_Kluster!$A$2:$A$${Math.max(2, kluster.length + 1)}`);
    if (module === 'pendidikan') list('program', '"Berjalan,Proses Kerja Sama,Menunggu Tahun Ajaran Baru,Belum Ada"');
    if (module === 'agenda') list('kategori', '"Rapat,Kunjungan,Pembinaan,Monev-Audit,Lainnya"');

    if (variant === 'ref') {
      upt.forEach((u) => {
        const base = { kode_upt: u.kode, nama_upt: u.nama };
        if (module === 'pangan') bidang.forEach((b) => ws.addRow({ ...base, periode: today.slice(0, 7), bidang: b.nama }));
        else if (module === 'umkm') ws.addRow({ ...base, bulan: today.slice(0, 7) });
        else if (module === 'pidana' || module === 'pendidikan') ws.addRow({ ...base, tanggal: today });
      });
    }
  }
  if (module === 'pangan') ['omzet', 'upah'].forEach((k) => { ws.getColumn(idx(k)).numFmt = '#,##0'; });
  if (module === 'umkm') ws.getColumn(idx('omzet')).numFmt = '#,##0';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
