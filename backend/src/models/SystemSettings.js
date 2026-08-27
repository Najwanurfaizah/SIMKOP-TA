const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const SystemSettings = sequelize.define('SystemSettings', {
  setting_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  setting_key: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  setting_value: { type: DataTypes.TEXT },
  description: { type: DataTypes.STRING(255) }
}, {
  tableName: 'system_settings',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = SystemSettings;
