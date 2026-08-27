const { Transaksi } = require('../models');

class TransaksiRepository {
  async create(data, transaction = null) {
    return await Transaksi.create(data, { transaction });
  }
}

module.exports = new TransaksiRepository();
