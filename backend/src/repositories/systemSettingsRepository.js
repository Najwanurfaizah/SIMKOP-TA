const { SystemSettings } = require('../models');

class SystemSettingsRepository {
  async findByKey(key, transaction = null) {
    return await SystemSettings.findOne({
      where: { setting_key: key },
      transaction
    });
  }
}

module.exports = new SystemSettingsRepository();
