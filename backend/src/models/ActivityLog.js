const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class ActivityLog extends Model {
  static associate({ User }) {
    ActivityLog.belongsTo(User, { foreignKey: 'user_id', as: 'user', onDelete: 'SET NULL' });
  }
}

ActivityLog.init({
  activity_log_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER },
  activity_type: { type: DataTypes.STRING(100), allowNull: false },
  description: { type: DataTypes.TEXT },
  reference_type: { type: DataTypes.STRING(100) },
  reference_id: { type: DataTypes.INTEGER },
  ip_address: { type: DataTypes.STRING(45) },
  user_agent: { type: DataTypes.TEXT }
}, {
  sequelize,
  modelName: 'ActivityLog',
  tableName: 'activity_log',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = ActivityLog;
