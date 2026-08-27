const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PengunduranDiri = sequelize.define('PengunduranDiri', {
  pengunduran_diri_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  alasan: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.ENUM('diajukan', 'ditinjau', 'disetujui', 'ditolak'), defaultValue: 'diajukan' },
  tanggal_pengajuan: { type: DataTypes.DATE },
  tanggal_persetujuan: { type: DataTypes.DATE },
  disetujui_oleh: { type: DataTypes.INTEGER },
  catatan: { type: DataTypes.TEXT },
  tanda_tangan: { type: DataTypes.TEXT },
  bank_pengembalian: { type: DataTypes.STRING(100) },
  no_rekening_pengembalian: { type: DataTypes.STRING(50) },
  bukti_transfer: { type: DataTypes.STRING(255) },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pengunduran_diri_id; } }
}, {
  tableName: 'pengunduran_diri',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = PengunduranDiri;