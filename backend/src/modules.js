// Daftar modul dashboard TV (urutan default slide) — SATU-SATUNYA sumber kebenaran.
export const MODULES = {
  pangan: { label: 'Pangan', title: 'Ketahanan Pangan', keyType: 'month' },
  umkm: { label: 'UMKM', title: 'UMKM — Gerai Karya Warga Binaan', keyType: 'year' },
  pidana: { label: 'Tindak Pidana', title: 'Tindak Pidana', keyType: 'date' },
  pendidikan: { label: 'Pendidikan', title: 'Pendidikan Warga Binaan', keyType: 'date' },
  agenda: { label: 'Agenda', title: 'Agenda', keyType: 'none' },
};
export const MODULE_KEYS = Object.keys(MODULES);
export const DATA_MODULES = ['pangan', 'umkm', 'pidana', 'pendidikan'];
export const isDataModule = (m) => DATA_MODULES.includes(m);
