// Format angka & tanggal Indonesia (dipakai untuk teks insight otomatis)
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** 1234567 -> "1.234.567"; null -> "-" ; 0 -> "0" */
export const idn = (n, d = 0) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '-' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: d, minimumFractionDigits: 0 }));
export const rupiah = (n) => (n === null || n === undefined ? '-' : 'Rp ' + idn(n));
export const r1 = (n) => Math.round(Number(n) * 10) / 10;
/** persentase 1 desimal, aman dibagi nol */
export const pct = (a, b) => (b > 0 ? r1((a / b) * 100) : 0);
export const monthLabel = (k) => (k ? `${BULAN[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}` : '');
export const monthShort = (k) => (k ? BULAN[Number(k.slice(5, 7)) - 1].slice(0, 3) : '');
export const dateLong = (iso) => {
  if (!iso) return '';
  const d = new Date(iso.slice(0, 10) + 'T00:00:00Z');
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const dateMed = (iso) => (iso ? `${Number(iso.slice(8, 10))} ${BULAN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : '');
export const BULAN_ID = BULAN;
