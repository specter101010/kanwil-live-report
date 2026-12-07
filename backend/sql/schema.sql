-- =====================================================================
-- SKEMA DATABASE — Dashboard TV Kanwil (MySQL 8 / MariaDB 10.5+)
-- 1 layar TV, 5 modul: Pangan, UMKM, Tindak Pidana, Pendidikan, Agenda
-- =====================================================================
CREATE DATABASE IF NOT EXISTS tv_display CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tv_display;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS settings, audit_logs, import_history, import_sessions, agenda,
  pendidikan_data, pidana_data, umkm_sales, pangan_data, report_status, dataset_meta,
  inmate_reports, food_report_items, food_reports, master_komoditas, master_satuan,
  master_kapasitas_upt, master_kluster, master_bidang, master_upt, users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('admin','operator','viewer') NOT NULL DEFAULT 'operator',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------- MASTER DATA ----------------------------
CREATE TABLE master_upt (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kode VARCHAR(20) NOT NULL UNIQUE,
  nama VARCHAR(150) NOT NULL,
  nama_singkat VARCHAR(60) NULL,
  jenis VARCHAR(30) NOT NULL DEFAULT 'LAPAS',
  kota VARCHAR(80) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE master_bidang (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kode VARCHAR(20) NOT NULL UNIQUE,
  nama VARCHAR(80) NOT NULL UNIQUE,
  urutan INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE master_kluster (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(60) NOT NULL UNIQUE,
  urutan INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- --------------------- METADATA & STATUS PELAPORAN -------------------
-- Satu baris per modul per "kunci periode":
--   pangan = YYYY-MM | umkm = YYYY (tahun) | pidana & pendidikan = YYYY-MM-DD
CREATE TABLE dataset_meta (
  module ENUM('pangan','umkm','pidana','pendidikan') NOT NULL,
  period_key VARCHAR(10) NOT NULL,
  sumber VARCHAR(255) NOT NULL,
  cakupan VARCHAR(80) NULL,
  catatan VARCHAR(500) NULL,
  is_sample TINYINT(1) NOT NULL DEFAULT 0,
  updated_by INT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (module, period_key)
) ENGINE=InnoDB;

-- Status per satker. TIDAK ADA baris = "belum lapor".
--   pangan: period_key = YYYY-MM | umkm: YYYY-MM (per bulan) | pidana/pendidikan: YYYY-MM-DD
CREATE TABLE report_status (
  module ENUM('pangan','umkm','pidana','pendidikan') NOT NULL,
  period_key VARCHAR(10) NOT NULL,
  upt_id INT UNSIGNED NOT NULL,
  status ENUM('ada','nihil') NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (module, period_key, upt_id),
  CONSTRAINT fk_rs_upt FOREIGN KEY (upt_id) REFERENCES master_upt(id)
) ENGINE=InnoDB;

-- ------------------------------- 1. PANGAN ---------------------------
-- 1 baris = 1 UPT x 1 bidang x 1 bulan. NULL = sel kosong (tampil "-"), 0 = nol (tampil "0").
CREATE TABLE pangan_data (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  period CHAR(7) NOT NULL,
  upt_id INT UNSIGNED NOT NULL,
  bidang_id INT UNSIGNED NOT NULL,
  hasil_kg DECIMAL(16,2) NULL,
  omzet DECIMAL(18,2) NULL,
  wbp INT UNSIGNED NULL,
  upah DECIMAL(18,2) NULL,
  UNIQUE KEY uq_pangan (period, upt_id, bidang_id),
  CONSTRAINT fk_pg_upt FOREIGN KEY (upt_id) REFERENCES master_upt(id),
  CONSTRAINT fk_pg_bid FOREIGN KEY (bidang_id) REFERENCES master_bidang(id)
) ENGINE=InnoDB;

-- -------------------------------- 2. UMKM ----------------------------
-- 1 baris = 1 UPT x 1 bulan x 1 produk (omzet dalam rupiah penuh)
CREATE TABLE umkm_sales (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bulan CHAR(7) NOT NULL,
  upt_id INT UNSIGNED NOT NULL,
  kluster_id INT UNSIGNED NOT NULL,
  produk VARCHAR(120) NOT NULL,
  terjual INT UNSIGNED NULL,
  omzet DECIMAL(18,2) NULL,
  sisa_stok INT UNSIGNED NULL,
  UNIQUE KEY uq_umkm (bulan, upt_id, produk),
  KEY idx_umkm_bulan (bulan),
  CONSTRAINT fk_um_upt FOREIGN KEY (upt_id) REFERENCES master_upt(id),
  CONSTRAINT fk_um_kl FOREIGN KEY (kluster_id) REFERENCES master_kluster(id)
) ENGINE=InnoDB;

-- ----------------------------- 3. TINDAK PIDANA ----------------------
-- pidsus = bandar+pengedar+pengguna+teroris+tipikor+trafficking+money_laundering+illegal_logging+illegal_fishing+pidsus_lain
-- pidum  = pembunuhan+pencurian+penggelapan+uupa+pelecehan_seksual+pidum_lain
-- narkotika = bandar+pengedar+pengguna (BAGIAN dari pidsus; tidak dijumlah dua kali)
CREATE TABLE pidana_data (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tanggal DATE NOT NULL,
  upt_id INT UNSIGNED NOT NULL,
  total_penghuni INT UNSIGNED NULL,
  jumlah_narapidana INT UNSIGNED NULL,
  overstaying INT UNSIGNED NULL,
  bandar INT UNSIGNED NULL, pengedar INT UNSIGNED NULL, pengguna INT UNSIGNED NULL,
  teroris INT UNSIGNED NULL, tipikor INT UNSIGNED NULL, trafficking INT UNSIGNED NULL,
  money_laundering INT UNSIGNED NULL, illegal_logging INT UNSIGNED NULL, illegal_fishing INT UNSIGNED NULL, pidsus_lain INT UNSIGNED NULL,
  pembunuhan INT UNSIGNED NULL, pencurian INT UNSIGNED NULL, penggelapan INT UNSIGNED NULL, uupa INT UNSIGNED NULL, pidum_lain INT UNSIGNED NULL,
  pelecehan_seksual INT UNSIGNED NULL,
  penipuan INT UNSIGNED NULL,
  penganiayaan INT UNSIGNED NULL,
  perampokan INT UNSIGNED NULL,
  UNIQUE KEY uq_pidana (tanggal, upt_id),
  CONSTRAINT fk_pd_upt FOREIGN KEY (upt_id) REFERENCES master_upt(id)
) ENGINE=InnoDB;

-- ------------------------------- 4. PENDIDIKAN -----------------------
CREATE TABLE pendidikan_data (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tanggal DATE NOT NULL,
  upt_id INT UNSIGNED NOT NULL,
  napi INT UNSIGNED NULL,
  tahanan INT UNSIGNED NULL,
  buta_huruf INT UNSIGNED NULL, tidak_tamat_sd INT UNSIGNED NULL, sd INT UNSIGNED NULL, smp INT UNSIGNED NULL,
  sma INT UNSIGNED NULL, d3 INT UNSIGNED NULL, s1 INT UNSIGNED NULL,
  paket_a INT UNSIGNED NULL, paket_b INT UNSIGNED NULL, paket_c INT UNSIGNED NULL,
  lulus_a INT UNSIGNED NULL, lulus_b INT UNSIGNED NULL, lulus_c INT UNSIGNED NULL,
  status_program ENUM('berjalan','proses','menunggu','belum_ada') NOT NULL DEFAULT 'belum_ada',
  mulai_kerjasama DATE NULL,
  mitra VARCHAR(150) NULL,
  UNIQUE KEY uq_pendidikan (tanggal, upt_id),
  CONSTRAINT fk_pn_upt FOREIGN KEY (upt_id) REFERENCES master_upt(id)
) ENGINE=InnoDB;

-- --------------------------------- 5. AGENDA -------------------------
CREATE TABLE agenda (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tanggal DATE NOT NULL,
  jam_mulai CHAR(5) NOT NULL,
  jam_selesai CHAR(5) NOT NULL,
  kegiatan VARCHAR(200) NOT NULL,
  kategori ENUM('Rapat','Kunjungan','Pembinaan','Monev-Audit','Lainnya') NOT NULL DEFAULT 'Lainnya',
  lokasi VARCHAR(255) NULL,
  pic VARCHAR(120) NULL,
  poin_pembahasan TEXT NULL,
  penting TINYINT(1) NOT NULL DEFAULT 0,
  dibatalkan TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_agenda_tgl (tanggal, jam_mulai)
) ENGINE=InnoDB;

-- ------------------------------- IMPORT ------------------------------
CREATE TABLE import_sessions (
  id CHAR(36) PRIMARY KEY,
  module ENUM('pangan','umkm','pidana','pendidikan','agenda') NOT NULL,
  filename VARCHAR(255) NOT NULL,
  user_id INT UNSIGNED NULL,
  summary LONGTEXT NOT NULL,
  rows_json LONGTEXT NOT NULL,
  payload_json LONGTEXT NOT NULL,
  status ENUM('previewed','confirmed','cancelled','failed') NOT NULL DEFAULT 'previewed',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE import_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id CHAR(36) NULL,
  filename VARCHAR(255) NOT NULL,
  module ENUM('pangan','umkm','pidana','pendidikan','agenda') NOT NULL,
  user_id INT UNSIGNED NULL,
  total_rows INT UNSIGNED NOT NULL DEFAULT 0,
  success_rows INT UNSIGNED NOT NULL DEFAULT 0,
  failed_rows INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('success','partial','failed','cancelled') NOT NULL,
  notes VARCHAR(500) NULL,
  error_report LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_hist_created (created_at)
) ENGINE=InnoDB;

-- ----------------------------- AUDIT & SETTING -----------------------
CREATE TABLE audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  username VARCHAR(50) NULL,
  action VARCHAR(40) NOT NULL,
  module VARCHAR(40) NOT NULL,
  ref_type VARCHAR(40) NULL,
  ref_id VARCHAR(60) NULL,
  before_json LONGTEXT NULL,
  after_json LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_created (created_at),
  KEY idx_audit_module (module, action)
) ENGINE=InnoDB;

-- setting_key: 'tv.config' (JSON konfigurasi TV) | 'active.<modul>' (kunci periode yang dipasang manual)
CREATE TABLE settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
