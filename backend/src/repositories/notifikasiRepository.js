const { Notifikasi } = require('../models');

class NotifikasiRepository {
  async create(data, transaction = null) {
    return await Notifikasi.create(data, { transaction });
  }
}

module.exports = new NotifikasiRepository();
