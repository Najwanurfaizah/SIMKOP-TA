const sequelize = require('../config/database');
const Role = require('./Role');
const User = require('./User');
const Anggota = require('./Anggota');
const Pendaftaran = require('./Pendaftaran');
const Dokumen = require('./Dokumen');
const AktivasiAkun = require('./AktivasiAkun');
const Simpanan = require('./Simpanan');
const Pinjaman = require('./Pinjaman');
const Pencairan = require('./Pencairan');
const Angsuran = require('./Angsuran');
const PengunduranDiri = require('./PengunduranDiri');
const Transaksi = require('./Transaksi');
const Notifikasi = require('./Notifikasi');
const SystemSettings = require('./SystemSettings');
const ActivityLog = require('./ActivityLog');

// ========== ASSOCIATIONS ==========

// Role <-> User (1:N)
Role.hasMany(User, { foreignKey: 'role_id', as: 'users', onDelete: 'RESTRICT' });
User.belongsTo(Role, { foreignKey: 'role_id', as: 'userRole', onDelete: 'RESTRICT' });

// User <-> Anggota (1:1)
User.hasOne(Anggota, { foreignKey: 'user_id', as: 'anggota', onDelete: 'SET NULL' });
Anggota.belongsTo(User, { foreignKey: 'user_id', as: 'user', onDelete: 'SET NULL' });

// User <-> Pendaftaran (1:N)
User.hasMany(Pendaftaran, { foreignKey: 'user_id', as: 'pendaftaran_dibuat', onDelete: 'RESTRICT' });
Pendaftaran.belongsTo(User, { foreignKey: 'user_id', as: 'pembuat', onDelete: 'RESTRICT' });

// Anggota <-> Pendaftaran (1:1)
Anggota.hasOne(Pendaftaran, { foreignKey: 'anggota_id', as: 'pendaftaran', onDelete: 'RESTRICT' });
Pendaftaran.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });

// Pendaftaran <-> Dokumen (1:1)
Pendaftaran.hasOne(Dokumen, { foreignKey: 'pendaftaran_id', as: 'dokumen', onDelete: 'CASCADE' });
Dokumen.belongsTo(Pendaftaran, { foreignKey: 'pendaftaran_id', as: 'pendaftaran', onDelete: 'CASCADE' });

// Pendaftaran -> User (diverifikasi_oleh)
Pendaftaran.belongsTo(User, { foreignKey: 'diverifikasi_oleh', as: 'verifier', onDelete: 'SET NULL' });

// Anggota <-> AktivasiAkun (1:N)
Anggota.hasMany(AktivasiAkun, { foreignKey: 'anggota_id', as: 'aktivasi_akun', onDelete: 'CASCADE' });
AktivasiAkun.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'CASCADE' });

// Anggota <-> Simpanan (1:N)
Anggota.hasMany(Simpanan, { foreignKey: 'anggota_id', as: 'simpanan', onDelete: 'RESTRICT' });
Simpanan.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });

// Anggota <-> Pinjaman (1:N)
Anggota.hasMany(Pinjaman, { foreignKey: 'anggota_id', as: 'pinjaman', onDelete: 'RESTRICT' });
Pinjaman.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });

// Pinjaman -> User (reviewed_by, approved_by, rejected_by)
Pinjaman.belongsTo(User, { foreignKey: 'reviewed_by', as: 'reviewer', onDelete: 'SET NULL' });
Pinjaman.belongsTo(User, { foreignKey: 'approved_by', as: 'approver', onDelete: 'SET NULL' });
Pinjaman.belongsTo(User, { foreignKey: 'rejected_by', as: 'rejector', onDelete: 'SET NULL' });

// Pinjaman <-> Pinjaman (Self-reference untuk perpanjangan)
Pinjaman.belongsTo(Pinjaman, { foreignKey: 'pinjaman_sebelumnya_id', as: 'pinjaman_sebelumnya', onDelete: 'RESTRICT' });
Pinjaman.hasMany(Pinjaman, { foreignKey: 'pinjaman_sebelumnya_id', as: 'perpanjangan_pinjaman', onDelete: 'RESTRICT' });

// Pinjaman <-> Pencairan (1:1)
Pinjaman.hasOne(Pencairan, { foreignKey: 'pinjaman_id', as: 'pencairan', onDelete: 'RESTRICT' });
Pencairan.belongsTo(Pinjaman, { foreignKey: 'pinjaman_id', as: 'pinjaman', onDelete: 'RESTRICT' });

// Pencairan -> User (dicairkan_oleh)
Pencairan.belongsTo(User, { foreignKey: 'dicairkan_oleh', as: 'pencair', onDelete: 'SET NULL' });

// Pinjaman <-> Angsuran (1:N)
Pinjaman.hasMany(Angsuran, { foreignKey: 'pinjaman_id', as: 'angsuran', onDelete: 'RESTRICT' });
Angsuran.belongsTo(Pinjaman, { foreignKey: 'pinjaman_id', as: 'pinjaman', onDelete: 'RESTRICT' });

// Anggota <-> Angsuran (1:N)
Anggota.hasMany(Angsuran, { foreignKey: 'anggota_id', as: 'angsuran_anggota', onDelete: 'RESTRICT' });
Angsuran.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota_angsuran', onDelete: 'RESTRICT' });

// Anggota <-> PengunduranDiri (1:N) — satu anggota boleh punya histori pengunduran diri
Anggota.hasMany(PengunduranDiri, { foreignKey: 'anggota_id', as: 'pengunduran_diri', onDelete: 'RESTRICT' });
PengunduranDiri.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });

// PengunduranDiri -> User (disetujui_oleh)
PengunduranDiri.belongsTo(User, { foreignKey: 'disetujui_oleh', as: 'processor', onDelete: 'SET NULL' });

// User <-> Transaksi (1:N)
User.hasMany(Transaksi, { foreignKey: 'user_id', as: 'transaksi', onDelete: 'RESTRICT' });
Transaksi.belongsTo(User, { foreignKey: 'user_id', as: 'user', onDelete: 'RESTRICT' });

// Transaksi -> Simpanan/Angsuran
Simpanan.hasMany(Transaksi, { foreignKey: 'simpanan_id', as: 'transaksi', onDelete: 'SET NULL' });
Transaksi.belongsTo(Simpanan, { foreignKey: 'simpanan_id', as: 'simpanan', onDelete: 'SET NULL' });

Angsuran.hasMany(Transaksi, { foreignKey: 'angsuran_id', as: 'transaksi', onDelete: 'SET NULL' });
Transaksi.belongsTo(Angsuran, { foreignKey: 'angsuran_id', as: 'angsuran', onDelete: 'SET NULL' });

// User <-> Notifikasi (1:N)
User.hasMany(Notifikasi, { foreignKey: 'user_id', as: 'notifikasi', onDelete: 'CASCADE' });
Notifikasi.belongsTo(User, { foreignKey: 'user_id', as: 'user', onDelete: 'CASCADE' });

// User <-> ActivityLog (1:N)
User.hasMany(ActivityLog, { foreignKey: 'user_id', as: 'activity_log', onDelete: 'SET NULL' });
ActivityLog.belongsTo(User, { foreignKey: 'user_id', as: 'user', onDelete: 'SET NULL' });

module.exports = {
  sequelize,
  Role,
  User,
  Anggota,
  Pendaftaran,
  Dokumen,
  AktivasiAkun,
  Simpanan,
  Pinjaman,
  Pencairan,
  Angsuran,
  PengunduranDiri,
  Transaksi,
  Notifikasi,
  SystemSettings,
  ActivityLog
};
