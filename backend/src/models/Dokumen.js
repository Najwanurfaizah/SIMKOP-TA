const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Dokumen = sequelize.define('Dokumen', {
  dokumen_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pendaftaran_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  foto_ktp: { type: DataTypes.STRING(255) },
  pas_foto: { type: DataTypes.STRING(255) },
  tanda_tangan: { type: DataTypes.TEXT('long') },
  dokumen_sk_kerja: { type: DataTypes.STRING(255) },
  dokumen_pendukung: { type: DataTypes.STRING(255) }
}, {
  tableName: 'dokumen',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Dokumen;