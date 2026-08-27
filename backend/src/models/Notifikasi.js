const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Notifikasi = sequelize.define('Notifikasi', {
  notifikasi_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  judul: { type: DataTypes.STRING(150), allowNull: false },
  pesan: { type: DataTypes.TEXT, allowNull: false },
  tipe: { type: DataTypes.STRING(50) },
  link: { type: DataTypes.STRING(255) },
  is_read: { type: DataTypes.BOOLEAN, defaultValue: false },
  read_at: { type: DataTypes.DATE },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.notifikasi_id; } }
}, {
  tableName: 'notifikasi',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Notifikasi;