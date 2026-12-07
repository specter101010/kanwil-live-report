// Format angka Indonesia untuk TV: titik ribuan, "Rp" untuk rupiah. Kosong = "-", nol = "0".
export const n = (v, d = 0) => (v === null || v === undefined || Number.isNaN(Number(v)) ? '-' : Number(v).toLocaleString('id-ID', { maximumFractionDigits: d }));
export const rp = (v) => (v === null || v === undefined ? '-' : 'Rp ' + n(Math.round(Number(v))));
export const pc = (v, d = 1) => (v === null || v === undefined ? '-' : `${n(v, d)}%`);
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BLN_L = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const hariOf = (iso) => HARI[new Date(iso + 'T00:00:00Z').getUTCDay()];
export const tglPendek = (iso) => `${Number(iso.slice(8, 10))} ${BLN[Number(iso.slice(5, 7)) - 1]}`;
export const tglPanjang = (iso) => `${hariOf(iso)}, ${Number(iso.slice(8, 10))} ${BLN_L[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
export const addDays = (iso, k) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };
export const jamOf = (ms, tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, sec: p.second, hm: `${p.hour}.${p.minute}` };
};
export const tglPendekFull = (iso) => `${hariOf(iso)}, ${Number(iso.slice(8, 10))} ${BLN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
