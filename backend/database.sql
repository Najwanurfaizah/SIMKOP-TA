CREATE DATABASE IF NOT EXISTS `db_simkop_final`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `db_simkop_final`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS
  `activity_log`,
  `notifikasi`,
  `pengunduran_diri`,
  `transaksi`,
  `angsuran`,
  `pencairan`,
  `pinjaman`,
  `simpanan`,
  `system_settings`,
  `aktivasi_akun`,
  `dokumen`,
  `pendaftaran_anggota`,
  `anggota`,
  `users`,
  `roles`;

SET FOREIGN_KEY_CHECKS = 1;


-- =========================================================
-- 1. ROLES
-- =========================================================

CREATE TABLE `roles` (
  `role_id` INT PRIMARY KEY AUTO_INCREMENT,
  `nama_role` VARCHAR(50) NOT NULL UNIQUE,
  `deskripsi` VARCHAR(255),
  `created_at` DATETIME,
  `updated_at` DATETIME
) ENGINE=InnoDB;


-- =========================================================
-- 2. USERS
-- Catatan:
-- nama_lengkap nullable karena anggota baru mendaftar akun
-- terlebih dahulu, kemudian melengkapi nama pada formulir.
-- Untuk anggota lama, nama dapat diisi saat aktivasi.
-- =========================================================

CREATE TABLE `users` (
  `user_id` INT PRIMARY KEY AUTO_INCREMENT,
  `role_id` INT NOT NULL,

  `email` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `nama_lengkap` VARCHAR(150),
  `no_hp` VARCHAR(20),
  `foto_profil` VARCHAR(255),

  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `last_login` DATETIME,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_users_role`
    FOREIGN KEY (`role_id`)
    REFERENCES `roles` (`role_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 3. ANGGOTA
--
-- user_id nullable:
-- anggota lama dapat sudah ada di database tetapi belum
-- mempunyai akun.
--
-- Calon anggota juga menggunakan role ANGGOTA. Status calon
-- dibedakan melalui status_keanggotaan.
-- =========================================================

CREATE TABLE `anggota` (
  `anggota_id` INT PRIMARY KEY AUTO_INCREMENT,
  `user_id` INT UNIQUE,

  `no_anggota` VARCHAR(50) UNIQUE,
  `nip_nik` VARCHAR(50) NOT NULL UNIQUE,

  `nama_lengkap` VARCHAR(150) NOT NULL,
  `tempat_lahir` VARCHAR(100),
  `tanggal_lahir` DATE,
  `jenis_kelamin` ENUM('L','P'),

  `alamat` TEXT,
  `no_hp` VARCHAR(20),

  `status_kepegawaian` ENUM('pns','non_pns') NOT NULL,
  `unit_kerja` VARCHAR(150),
  `jabatan` VARCHAR(100),
  `pangkat_golongan` VARCHAR(100),

  `no_rekening` VARCHAR(50),
  `bank` VARCHAR(100),

  `status_keanggotaan` ENUM(
    'menunggu_pembayaran',
    'menunggu_verifikasi',
    'aktif',
    'ditolak',
    'mengundurkan_diri',
    'nonaktif'
  ) NOT NULL DEFAULT 'menunggu_pembayaran',

  `tanggal_daftar` DATE,
  `tanggal_bergabung` DATE,
  `tanggal_keluar` DATE,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_anggota_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 4. PENDAFTARAN ANGGOTA
--
-- Menyimpan proses pengajuan. Data pendaftaran dipertahankan
-- sebagai snapshot data yang diajukan calon anggota.
-- =========================================================

CREATE TABLE `pendaftaran_anggota` (
  `pendaftaran_id` INT PRIMARY KEY AUTO_INCREMENT,

  `user_id` INT NOT NULL,
  `anggota_id` INT NOT NULL UNIQUE,

  `nip_nik` VARCHAR(50) NOT NULL,
  `nama_lengkap` VARCHAR(150) NOT NULL,
  `jenis_kelamin` ENUM('L','P') NOT NULL,
  `tempat_lahir` VARCHAR(100),
  `tanggal_lahir` DATE,
  `alamat` TEXT,
  `no_hp` VARCHAR(20),

  `unit_kerja` VARCHAR(150),
  `jabatan` VARCHAR(100),
  `pangkat_golongan` VARCHAR(100),
  `status_kepegawaian` ENUM('pns','non_pns') NOT NULL,

  `status_pendaftaran` ENUM(
    'menunggu_pembayaran',
    'menunggu_verifikasi',
    'perlu_perbaikan',
    'disetujui',
    'ditolak'
  ) NOT NULL DEFAULT 'menunggu_pembayaran',

  `catatan_verifikasi` TEXT,
  `diverifikasi_oleh` INT,
  `tanggal_verifikasi` DATETIME,
  `submitted_at` DATETIME,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_pendaftaran_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `fk_pendaftaran_anggota`
    FOREIGN KEY (`anggota_id`)
    REFERENCES `anggota` (`anggota_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `fk_pendaftaran_verifikator`
    FOREIGN KEY (`diverifikasi_oleh`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 5. DOKUMEN PENDAFTARAN
-- =========================================================

CREATE TABLE `dokumen` (
  `dokumen_id` INT PRIMARY KEY AUTO_INCREMENT,
  `pendaftaran_id` INT NOT NULL UNIQUE,

  `foto_ktp` VARCHAR(255),
  `pas_foto` VARCHAR(255),
  `tanda_tangan` TEXT,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_dokumen_pendaftaran`
    FOREIGN KEY (`pendaftaran_id`)
    REFERENCES `pendaftaran_anggota` (`pendaftaran_id`)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 6. AKTIVASI AKUN ANGGOTA LAMA
-- =========================================================

CREATE TABLE `aktivasi_akun` (
  `aktivasi_id` INT PRIMARY KEY AUTO_INCREMENT,
  `anggota_id` INT NOT NULL,

  `token_hash` VARCHAR(255) NOT NULL UNIQUE,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME,

  `status` ENUM(
    'aktif',
    'digunakan',
    'kadaluarsa'
  ) NOT NULL DEFAULT 'aktif',

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_aktivasi_anggota`
    FOREIGN KEY (`anggota_id`)
    REFERENCES `anggota` (`anggota_id`)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 7. SYSTEM SETTINGS
-- =========================================================

CREATE TABLE `system_settings` (
  `setting_id` INT PRIMARY KEY AUTO_INCREMENT,
  `setting_key` VARCHAR(100) NOT NULL UNIQUE,
  `setting_value` TEXT,
  `description` VARCHAR(255),
  `created_at` DATETIME,
  `updated_at` DATETIME
) ENGINE=InnoDB;


-- =========================================================
-- 8. SIMPANAN
-- =========================================================

CREATE TABLE `simpanan` (
  `simpanan_id` INT PRIMARY KEY AUTO_INCREMENT,
  `anggota_id` INT NOT NULL,

  `jenis` ENUM(
    'pokok',
    'wajib',
    'sukarela'
  ) NOT NULL,

  `jumlah` DECIMAL(15,2) NOT NULL,

  `status` ENUM(
    'belum_bayar',
    'pending',
    'lunas',
    'gagal'
  ) NOT NULL DEFAULT 'belum_bayar',

  `tanggal_pembayaran` DATETIME,
  `keterangan` TEXT,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_simpanan_anggota`
    FOREIGN KEY (`anggota_id`)
    REFERENCES `anggota` (`anggota_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;


-- =========================================================
-- 9. PINJAMAN
--
-- Detail pencairan dipisahkan ke tabel pencairan.
-- =========================================================

CREATE TABLE `pinjaman` (
  `pinjaman_id` INT PRIMARY KEY AUTO_INCREMENT,
  `anggota_id` INT NOT NULL,

  `nomor_pinjaman` VARCHAR(50) UNIQUE,

  `jenis_pinjaman` ENUM(
    'pertama',
    'berikutnya'
  ) NOT NULL,

  `jumlah_pinjaman` DECIMAL(15,2) NOT NULL,
  `tenor` INT NOT NULL,
  `tujuan` TEXT NOT NULL,

  `status` ENUM(
    'diajukan',
    'ditinjau',
    'disetujui_ketua',
    'ditolak_bendahara',
    'ditolak_ketua',
    'dicairkan',
    'selesai'
  ) NOT NULL DEFAULT 'diajukan',

  `tanggal_pengajuan` DATETIME,

  `reviewed_by` INT,
  `tanggal_review` DATETIME,
  `catatan_bendahara` TEXT,

  `approved_by` INT,
  `tanggal_persetujuan` DATETIME,
  `catatan_ketua` TEXT,

  `rejected_by` INT,
  `catatan_penolakan` TEXT,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_pinjaman_anggota`
    FOREIGN KEY (`anggota_id`)
    REFERENCES `anggota` (`anggota_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `fk_pinjaman_reviewer`
    FOREIGN KEY (`reviewed_by`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL,

  CONSTRAINT `fk_pinjaman_approver`
    FOREIGN KEY (`approved_by`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL,

  CONSTRAINT `fk_pinjaman_rejector`
    FOREIGN KEY (`rejected_by`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 10. PENCAIRAN
-- =========================================================

CREATE TABLE `pencairan` (
  `pencairan_id` INT PRIMARY KEY AUTO_INCREMENT,
  `pinjaman_id` INT NOT NULL UNIQUE,

  `tanggal_pencairan` DATETIME,
  `jumlah_pencairan` DECIMAL(15,2) NOT NULL,

  `bank_tujuan` VARCHAR(100),
  `no_rekening_tujuan` VARCHAR(50),

  `status` ENUM(
    'menunggu',
    'dicairkan',
    'gagal'
  ) NOT NULL DEFAULT 'menunggu',

  `dicairkan_oleh` INT,
  `keterangan` TEXT,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_pencairan_pinjaman`
    FOREIGN KEY (`pinjaman_id`)
    REFERENCES `pinjaman` (`pinjaman_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `fk_pencairan_user`
    FOREIGN KEY (`dicairkan_oleh`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 11. ANGSURAN
-- =========================================================

CREATE TABLE `angsuran` (
  `angsuran_id` INT PRIMARY KEY AUTO_INCREMENT,
  `pinjaman_id` INT NOT NULL,
  `anggota_id` INT NOT NULL,

  `angsuran_ke` INT NOT NULL,

  `jumlah_pokok` DECIMAL(15,2) NOT NULL,
  `jumlah_jasa` DECIMAL(15,2) NOT NULL,
  `total_angsuran` DECIMAL(15,2) NOT NULL,
  `jumlah_dibayar` DECIMAL(15,2) NOT NULL DEFAULT 0,

  `jatuh_tempo` DATE,
  `tanggal_bayar` DATETIME,

  `status` ENUM(
    'belum_bayar',
    'pending',
    'sebagian',
    'lunas',
    'terlambat'
  ) NOT NULL DEFAULT 'belum_bayar',

  `denda` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `keterangan` TEXT,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_angsuran_pinjaman`
    FOREIGN KEY (`pinjaman_id`)
    REFERENCES `pinjaman` (`pinjaman_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `fk_angsuran_anggota`
    FOREIGN KEY (`anggota_id`)
    REFERENCES `anggota` (`anggota_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `uq_angsuran_nomor`
    UNIQUE (`pinjaman_id`, `angsuran_ke`)
) ENGINE=InnoDB;


-- =========================================================
-- 12. TRANSAKSI / PEMBAYARAN
-- Salah satu: simpanan_id ATAU angsuran_id.
-- =========================================================

CREATE TABLE `transaksi` (
  `transaksi_id` INT PRIMARY KEY AUTO_INCREMENT,

  `user_id` INT NOT NULL,
  `simpanan_id` INT,
  `angsuran_id` INT,

  `tipe` ENUM(
    'simpanan_pokok',
    'simpanan_wajib',
    'simpanan_sukarela',
    'angsuran'
  ) NOT NULL,

  `jumlah` DECIMAL(15,2) NOT NULL,

  `midtrans_order_id` VARCHAR(100) NOT NULL UNIQUE,
  `midtrans_transaction_id` VARCHAR(100),

  `payment_type` VARCHAR(50),
  `transaction_status` VARCHAR(50),
  `fraud_status` VARCHAR(50),
  `status_code` VARCHAR(10),

  `snap_token` TEXT,
  `redirect_url` TEXT,

  `status` ENUM(
    'pending',
    'settlement',
    'expire',
    'cancel',
    'deny',
    'failure'
  ) NOT NULL DEFAULT 'pending',

  `paid_at` DATETIME,
  `raw_response` TEXT,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_transaksi_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `fk_transaksi_simpanan`
    FOREIGN KEY (`simpanan_id`)
    REFERENCES `simpanan` (`simpanan_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL,

  CONSTRAINT `fk_transaksi_angsuran`
    FOREIGN KEY (`angsuran_id`)
    REFERENCES `angsuran` (`angsuran_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL,

  CONSTRAINT `chk_transaksi_target`
    CHECK (
      (`simpanan_id` IS NOT NULL AND `angsuran_id` IS NULL)
      OR
      (`simpanan_id` IS NULL AND `angsuran_id` IS NOT NULL)
    )
) ENGINE=InnoDB;


-- =========================================================
-- 13. PENGUNDURAN DIRI
-- =========================================================

CREATE TABLE `pengunduran_diri` (
  `pengunduran_diri_id` INT PRIMARY KEY AUTO_INCREMENT,
  `anggota_id` INT NOT NULL UNIQUE,

  `alasan` TEXT NOT NULL,

  `status` ENUM(
    'diajukan',
    'ditinjau',
    'disetujui',
    'ditolak'
  ) NOT NULL DEFAULT 'diajukan',

  `tanggal_pengajuan` DATETIME,
  `tanggal_persetujuan` DATETIME,

  `disetujui_oleh` INT,
  `catatan` TEXT,
  `tanda_tangan` TEXT,

  `bank_pengembalian` VARCHAR(100),
  `no_rekening_pengembalian` VARCHAR(50),

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_pengunduran_anggota`
    FOREIGN KEY (`anggota_id`)
    REFERENCES `anggota` (`anggota_id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT `fk_pengunduran_approver`
    FOREIGN KEY (`disetujui_oleh`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- 14. NOTIFIKASI
-- =========================================================

CREATE TABLE `notifikasi` (
  `notifikasi_id` INT PRIMARY KEY AUTO_INCREMENT,
  `user_id` INT NOT NULL,

  `judul` VARCHAR(150) NOT NULL,
  `pesan` TEXT NOT NULL,
  `tipe` VARCHAR(50),
  `link` VARCHAR(255),

  `is_read` BOOLEAN NOT NULL DEFAULT FALSE,
  `read_at` DATETIME,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_notifikasi_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;


-- =========================================================
-- 15. ACTIVITY LOG
-- reference_id sengaja tidak memakai FK karena log dapat
-- merujuk ke berbagai jenis data.
-- =========================================================

CREATE TABLE `activity_log` (
  `activity_log_id` INT PRIMARY KEY AUTO_INCREMENT,

  `user_id` INT,
  `activity_type` VARCHAR(100) NOT NULL,
  `description` TEXT,

  `reference_type` VARCHAR(100),
  `reference_id` INT,

  `ip_address` VARCHAR(45),
  `user_agent` TEXT,

  `created_at` DATETIME,
  `updated_at` DATETIME,

  CONSTRAINT `fk_activity_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `users` (`user_id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB;


-- =========================================================
-- INDEX TAMBAHAN
-- =========================================================

CREATE INDEX `idx_anggota_status`
  ON `anggota` (`status_keanggotaan`);

CREATE INDEX `idx_pendaftaran_status`
  ON `pendaftaran_anggota` (`status_pendaftaran`);

CREATE INDEX `idx_pendaftaran_user`
  ON `pendaftaran_anggota` (`user_id`);

CREATE INDEX `idx_simpanan_anggota`
  ON `simpanan` (`anggota_id`);

CREATE INDEX `idx_simpanan_status`
  ON `simpanan` (`status`);

CREATE INDEX `idx_pinjaman_anggota`
  ON `pinjaman` (`anggota_id`);

CREATE INDEX `idx_pinjaman_status`
  ON `pinjaman` (`status`);

CREATE INDEX `idx_angsuran_anggota`
  ON `angsuran` (`anggota_id`);

CREATE INDEX `idx_angsuran_status`
  ON `angsuran` (`status`);

CREATE INDEX `idx_transaksi_status`
  ON `transaksi` (`status`);

CREATE INDEX `idx_notifikasi_user_read`
  ON `notifikasi` (`user_id`, `is_read`);

CREATE INDEX `idx_activity_user`
  ON `activity_log` (`user_id`);

CREATE INDEX `idx_aktivasi_anggota_status`
  ON `aktivasi_akun` (`anggota_id`, `status`);


-- =========================================================
-- SEED ROLE
-- =========================================================

INSERT INTO `roles` (`nama_role`, `deskripsi`, `created_at`, `updated_at`)
VALUES
  ('ANGGOTA', 'Pengguna/anggota koperasi', NOW(), NOW()),
  ('BENDAHARA', 'Pengelola administrasi dan keuangan koperasi', NOW(), NOW()),
  ('KETUA', 'Pihak yang memberikan persetujuan akhir pinjaman', NOW(), NOW());
