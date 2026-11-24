const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pendaftaran = sequelize.define('Pendaftaran', {
  pendaftaran_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  nip_nik: { type: DataTypes.STRING(50), allowNull: false },
  nama_lengkap: { type: DataTypes.STRING(150), allowNull: false },
  jenis_kelamin: { type: DataTypes.ENUM('L', 'P'), allowNull: true },
  tempat_lahir: { type: DataTypes.STRING(100) },
  tanggal_lahir: { type: DataTypes.DATEONLY },
  alamat: { type: DataTypes.TEXT },
  no_hp: { type: DataTypes.STRING(20) },
  unit_kerja: { type: DataTypes.STRING(150) },
  jabatan: { type: DataTypes.STRING(100) },
  pangkat_golongan: { type: DataTypes.STRING(100) },
  status_kepegawaian: { type: DataTypes.ENUM('pns', 'non_pns'), allowNull: false },
  status_pendaftaran: { 
    type: DataTypes.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'perlu_perbaikan', 'disetujui', 'ditolak'),
    defaultValue: 'menunggu_pembayaran'
  },
  catatan_verifikasi: { type: DataTypes.TEXT },
  diverifikasi_oleh: { type: DataTypes.INTEGER },
  tanggal_verifikasi: { type: DataTypes.DATE },
  submitted_at: { type: DataTypes.DATE },
  tracking_token_hash: { type: DataTypes.STRING(64) },
  tracking_token_expires_at: { type: DataTypes.DATE },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pendaftaran_id; } },
  status: { type: DataTypes.VIRTUAL, get() { return this.status_pendaftaran; } }
}, {
  tableName: 'pendaftaran_anggota',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pendaftaran;