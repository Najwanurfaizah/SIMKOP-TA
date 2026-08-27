const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Role = sequelize.define('Role', {
  role_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nama_role: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  deskripsi: { type: DataTypes.STRING(255) }
}, {
  tableName: 'roles',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Role;