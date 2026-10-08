const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pinjaman = sequelize.define('Pinjaman', {
  pinjaman_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  nomor_pinjaman: { type: DataTypes.STRING(50), unique: true },
  jenis_pinjaman: { type: DataTypes.ENUM('pertama', 'berikutnya', 'perpanjangan'), allowNull: false },
  pinjaman_sebelumnya_id: { type: DataTypes.INTEGER, allowNull: true },
  jumlah_pinjaman: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  sisa_pinjaman_lama: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  dana_risiko: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  jumlah_ditransfer: { type: DataTypes.DECIMAL(15, 2), allowNull: true },
  tenor: { type: DataTypes.INTEGER, allowNull: false },
  tujuan: { type: DataTypes.TEXT, allowNull: false },
  status: { 
    type: DataTypes.ENUM('diajukan', 'ditinjau', 'disetujui_ketua', 'ditolak_bendahara', 'ditolak_ketua', 'dicairkan', 'selesai'),
    defaultValue: 'diajukan'
  },
  tanggal_pengajuan: { type: DataTypes.DATE },
  reviewed_by: { type: DataTypes.INTEGER },
  tanggal_review: { type: DataTypes.DATE },
  catatan_bendahara: { type: DataTypes.TEXT },
  approved_by: { type: DataTypes.INTEGER },
  tanggal_persetujuan: { type: DataTypes.DATE },
  catatan_ketua: { type: DataTypes.TEXT },
  tanda_tangan_ketua: { type: DataTypes.TEXT('long') },
  tanda_tangan_pemohon: { type: DataTypes.TEXT('long') },
  rejected_by: { type: DataTypes.INTEGER },
  catatan_penolakan: { type: DataTypes.TEXT },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pinjaman_id; } }
}, {
  tableName: 'pinjaman',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pinjaman;