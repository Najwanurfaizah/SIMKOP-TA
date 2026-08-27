const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ActivityLog = sequelize.define('ActivityLog', {
  activity_log_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER },
  activity_type: { type: DataTypes.STRING(100), allowNull: false },
  description: { type: DataTypes.TEXT },
  reference_type: { type: DataTypes.STRING(100) },
  reference_id: { type: DataTypes.INTEGER },
  ip_address: { type: DataTypes.STRING(45) },
  user_agent: { type: DataTypes.TEXT }
}, {
  tableName: 'activity_log',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = ActivityLog;