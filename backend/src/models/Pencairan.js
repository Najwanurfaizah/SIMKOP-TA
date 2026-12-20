const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Pencairan extends Model {
  static associate({ Pinjaman, User }) {
    Pencairan.belongsTo(Pinjaman, { foreignKey: 'pinjaman_id', as: 'pinjaman', onDelete: 'RESTRICT' });
    Pencairan.belongsTo(User, { foreignKey: 'dicairkan_oleh', as: 'pencair', onDelete: 'SET NULL' });
  }

  isDicairkan() {
    return this.status === 'dicairkan';
  }
}

Pencairan.init({
  pencairan_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pinjaman_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  tanggal_pencairan: { type: DataTypes.DATE },
  jumlah_pencairan: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  bank_tujuan: { type: DataTypes.STRING(100) },
  no_rekening_tujuan: { type: DataTypes.STRING(50) },
  bukti_pencairan: { type: DataTypes.STRING(255) },
  status: { type: DataTypes.ENUM('menunggu', 'dicairkan', 'gagal'), defaultValue: 'menunggu' },
  dicairkan_oleh: { type: DataTypes.INTEGER },
  keterangan: { type: DataTypes.TEXT }
}, {
  sequelize,
  modelName: 'Pencairan',
  tableName: 'pencairan',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pencairan;
