# Deploy Display TV ke Vercel

Alamat utama membuka layar TV tanpa akun. Panel petugas tersedia di `/admin`, dengan halaman masuk di `/login`.

## 1. Pindahkan database MySQL lokal ke TiDB Cloud

1. Jika perbaikan Tindak Pidana terbaru belum diimpor, terapkan dulu di database lokal. [SQL perbaikan Tindak Pidana](https://chatgpt.com/library?file_id=libfile_415c4960ba448191adaad54fe3e68895&account_id=personal)
2. Di phpMyAdmin, pilih database `tv_display`, lalu **Export → Custom → SQL**. Pilih struktur dan data. Jika tersedia, nonaktifkan opsi **Add CREATE DATABASE / USE**. Simpan sebagai `tv_display.sql`.
3. Buat instance [TiDB Cloud Starter](https://tidbcloud.com/) dengan **MySQL-compatible**. Biarkan batas belanja tanpa penambahan berbayar jika ingin tetap menggunakan kuota gratis. TiDB Cloud Starter menyediakan 5 GiB row storage dan 50 juta Request Units per bulan per instance gratis yang memenuhi syarat. [Kuota TiDB](https://docs.pingcap.com/tidbcloud/serverless-limitations/)
4. Di TiDB Cloud, klik **Connect → Public Endpoint**, isi password, pilih **MySQL CLI**, dan jalankan perintah koneksi dari TiDB. Gunakan username lengkap yang disediakan TiDB dan parameter TLS dari dialognya. [Panduan koneksi](https://docs.pingcap.com/tidbcloud/connect-via-standard-connection-serverless/)
5. Setelah masuk ke terminal MySQL, jalankan ini. Ganti path dengan lokasi export lu. Untuk Windows, pakai `/` di path.

   ```sql
   CREATE DATABASE IF NOT EXISTS tv_display CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   USE tv_display;
   SOURCE C:/backup/tv_display.sql
   SELECT COUNT(*) AS laporan_pidana FROM pidana_data;
   ```

   Jalankan impor di database cloud yang baru. Hentikan bila client melaporkan kesalahan dan periksa pesan pertama. Export membawa akun yang sudah ada. Ganti akun/password bawaan lokal sebelum endpoint dipublikasikan. [Panduan impor TiDB](https://docs.pingcap.com/tidbcloud/import-with-mysql-cli-serverless/)

## 2. Deploy API Express

1. Push folder `frontend` dan `backend` ke repo. Simpan file export, SQL data riil, dan file `.env` di luar repo. SQL data hanya diperlukan saat impor.
2. Buat project Vercel dari repo dan pilih **Root Directory `backend`**. Vercel mendeteksi Express melalui `src/server.js`. Sisakan pengaturan build bawaan. [Express on Vercel](https://vercel.com/docs/frameworks/backend/express)
3. Isi **Settings → Environment Variables** untuk Production. Ganti domain contoh dengan nama frontend yang akan dipakai.

   | Variabel | Isi |
   | --- | --- |
   | `DB_HOST` | Host dari dialog TiDB |
   | `DB_PORT` | Port dari dialog TiDB, biasanya `4000` |
   | `DB_USER` | Username lengkap dari dialog TiDB |
   | `DB_PASSWORD` | Password koneksi TiDB |
   | `DB_NAME` | `tv_display` |
   | `DB_SSL` | `true` |
   | `JWT_SECRET` | Rahasia acak minimal 32 karakter, misalnya dari `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` |
   | `CORS_ORIGIN` | Origin frontend, misalnya `https://display-tv.vercel.app` |
   | `STORE_IMPORT_FILES` | `false` |

4. Deploy, lalu buka `https://NAMA-BACKEND.vercel.app/api/health`. Harus keluar `{"ok":true}`. Coba juga `/api/display/tv` untuk JSON laporan publik.

## 3. Deploy frontend Vite

1. Buat project Vercel kedua dari repo yang sama. Pilih **Root Directory `frontend`** dan preset **Vite**.
2. Isi `VITE_API_ORIGIN=https://NAMA-BACKEND.vercel.app`. Isi origin saja, tanpa `/api`. Deploy.
3. Samakan `CORS_ORIGIN` backend dengan domain frontend yang benar lalu redeploy backend jika variabelnya berubah.
4. Tes alamat utama serta `/tv/pidana` di jendela incognito. Tes `/admin` dan login akun petugas. Di deployment dua project, TV menarik laporan terbaru setiap 60 detik.

Halaman TV dan JSON laporan tampil ke siapa pun yang dapat membuka URL publik. Pastikan laporan tersebut boleh dipublikasikan. Vercel Hobby ditujukan untuk penggunaan pribadi/nonkomersial. Untuk penggunaan resmi, cek kebijakan instansi dan paket hosting yang sesuai. [Ketentuan Vercel](https://vercel.com/legal/terms)
