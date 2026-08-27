const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Anggota = sequelize.define('Anggota', {
  anggota_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, unique: true },
  no_anggota: { type: DataTypes.STRING(50), unique: true },
  nip_nik: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  nama_lengkap: { type: DataTypes.STRING(150), allowNull: false },
  tempat_lahir: { type: DataTypes.STRING(100) },
  tanggal_lahir: { type: DataTypes.DATEONLY },
  jenis_kelamin: { type: DataTypes.ENUM('L', 'P') },
  alamat: { type: DataTypes.TEXT },
  no_hp: { type: DataTypes.STRING(20) },
  status_kepegawaian: { type: DataTypes.ENUM('pns', 'non_pns'), allowNull: false },
  unit_kerja: { type: DataTypes.STRING(150) },
  jabatan: { type: DataTypes.STRING(100) },
  pangkat_golongan: { type: DataTypes.STRING(100) },
  no_rekening: { type: DataTypes.STRING(50) },
  bank: { type: DataTypes.STRING(100) },
  status_keanggotaan: { 
    type: DataTypes.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'aktif', 'ditolak', 'mengundurkan_diri', 'nonaktif'),
    defaultValue: 'menunggu_pembayaran' 
  },
  tanggal_daftar: { type: DataTypes.DATEONLY },
  tanggal_bergabung: { type: DataTypes.DATEONLY },
  tanggal_keluar: { type: DataTypes.DATEONLY },
  
  // Compatibility virtual fields for frontend
  id: {
    type: DataTypes.VIRTUAL,
    get() { return this.anggota_id; }
  },
  foto: {
    type: DataTypes.VIRTUAL,
    get() { return this.user ? this.user.foto_profil : null; }
  }
}, {
  tableName: 'anggota',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Anggota;