const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AktivasiAkun = sequelize.define('AktivasiAkun', {
  aktivasi_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  token_hash: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  used_at: { type: DataTypes.DATE },
  status: { type: DataTypes.ENUM('aktif', 'digunakan', 'kadaluarsa'), defaultValue: 'aktif' }
}, {
  tableName: 'aktivasi_akun',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = AktivasiAkun;