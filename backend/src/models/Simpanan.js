const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Simpanan = sequelize.define('Simpanan', {
  simpanan_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  jenis: { type: DataTypes.ENUM('pokok', 'wajib'), allowNull: false },
  jumlah: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  periode: { type: DataTypes.STRING(7) },
  due_date: { type: DataTypes.DATEONLY },
  status: { type: DataTypes.ENUM('belum_bayar', 'pending', 'lunas', 'gagal'), defaultValue: 'belum_bayar' },
  tanggal_pembayaran: { type: DataTypes.DATE },
  keterangan: { type: DataTypes.TEXT },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.simpanan_id; } }
}, {
  tableName: 'simpanan',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Simpanan;