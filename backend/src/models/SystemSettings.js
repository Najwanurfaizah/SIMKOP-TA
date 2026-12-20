const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class SystemSettings extends Model {
  static async findByKey(key, transaction = null) {
    return SystemSettings.findOne({
      where: { setting_key: key },
      transaction
    });
  }

  static async getNumericValue(key, defaultValue, transaction = null) {
    const record = await SystemSettings.findByKey(key, transaction);
    if (!record || record.setting_value === null || record.setting_value === undefined) {
      return defaultValue;
    }
    const parsed = parseFloat(record.setting_value);
    return Number.isNaN(parsed) ? defaultValue : parsed;
  }
}

SystemSettings.init({
  setting_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  setting_key: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  setting_value: { type: DataTypes.TEXT },
  description: { type: DataTypes.STRING(255) }
}, {
  sequelize,
  modelName: 'SystemSettings',
  tableName: 'system_settings',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = SystemSettings;
