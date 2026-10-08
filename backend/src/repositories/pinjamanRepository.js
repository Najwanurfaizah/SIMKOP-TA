const { Pinjaman } = require('../models');

class PinjamanRepository {
  async update(pinjaman, data, transaction = null) {
    return await pinjaman.update(data, { transaction });
  }
}

module.exports = new PinjamanRepository();
