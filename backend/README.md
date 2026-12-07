# Backend — Dashboard TV Kanwil (1 layar, 5 slide)

Express + MySQL/MariaDB. Satu layar TV (`/tv`) berisi 5 slide: **Pangan, UMKM, Tindak Pidana, Pendidikan, Agenda**.

## Menjalankan
```bash
npm install
cp .env.example .env        # isi DB_USER / DB_PASSWORD / JWT_SECRET
npm run db:setup            # buat skema (MENGHAPUS tabel lama) + data awal
npm run dev                 # http://localhost:4000
```
Login awal: `admin/admin123`, `operator/operator123`, `viewer/viewer123` (ganti segera).

> Skema berubah total dari versi lama (per-UPT, harian). `db:setup` membuat ulang seluruh tabel. Alternatif: import `sql/schema.sql` lalu `sql/seed.sql` lewat phpMyAdmin.

## Alur data
Upload Excel per modul (template kolom tetap) → pratinjau & validasi → **Simpan** → langsung tayang di TV.
Data satker-periode yang ada di file *menggantikan* data lama; satker yang tidak ada di file tidak berubah.
Status per satker: **ada data / NIHIL / belum lapor** (belum lapor = tidak ada baris).

## API ringkas
- Publik: `GET /api/display/tv` (seluruh 5 modul), `GET /api/display/stream` (SSE)
- Admin: `/api/imports/*`, `/api/data/:modul`, `/api/agenda`, `/api/tv-admin/config`, `/api/master/*`, `/api/users`, `/api/audit-logs`

Semua total, persentase, ranking, dan insight dihitung di `src/services/analytics.js`.

### Pembaruan TV pada database yang sudah dipakai

Jalankan `npm ci`, lalu `npm run db:upgrade-tv` dari folder backend dengan
konfigurasi database lama. Skrip hanya menambah kolom yang belum ada.
Gunakan skrip upgrade ini untuk database yang sudah berisi data. Perintah
`db:migrate` dan `db:setup` membuat ulang skema.

Di admin Agenda, aktifkan **Tandai penting** untuk menampilkan label merah.

### Input laporan manual

Pangan, UMKM, Tindak Pidana, dan Pendidikan menggunakan tombol **Input manual**.
Isi satu UPT dan periode, lalu periksa data dan konfirmasi. Jika UPT dan periode
sudah pernah dilaporkan, simpan mengganti laporan tersebut secara keseluruhan.
Agenda tetap diisi melalui menu Agenda. Riwayat impor lama masih bisa dibuka.

Jenis perkara pelecehan seksual ditampilkan di grup Pidana Umum untuk laporan
ini. Isikan hanya bila sumber mencatatnya secara terpisah; hindari memasukkan
penghuni yang sama ke kolom ini sekaligus ke UU Perlindungan Anak atau kolom lain.

### Rincian perkara dan data simulasi

Jalankan `npm run db:upgrade-tv` untuk menambah kolom Penipuan, Penganiayaan,
dan Perampokan pada database lama. Nilai `pidum_lain` lama tetap tercakup
dalam total Pidana Umum. Kolom tersebut tidak ditampilkan di layar TV.

Untuk menguji tabel dengan angka sintetis, jalankan
`npm run db:demo-pidana -- YYYY-MM-DD` dengan tanggal yang belum berisi
laporan. Pilih periode itu di panel admin untuk menayangkannya. Periode
tersebut ditandai sebagai simulasi dan tidak mengganti laporan yang sudah
ada. Jalankan pada database pengujian bila periode terbaru tayang otomatis.
