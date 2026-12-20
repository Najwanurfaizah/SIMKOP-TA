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

const models = {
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

// ========== ASSOCIATIONS ==========
Object.values(models).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(models);
  }
});

module.exports = {
  sequelize,
  ...models
};
