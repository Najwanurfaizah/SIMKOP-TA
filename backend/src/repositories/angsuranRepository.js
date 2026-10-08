const { Angsuran, Pinjaman } = require('../models');

class AngsuranRepository {
  async findByIdWithPinjaman(id, transaction = null) {
    return await Angsuran.findByPk(id, {
      include: [{ model: Pinjaman, as: 'pinjaman' }],
      transaction
    });
  }

  async update(angsuran, data, transaction = null) {
    return await angsuran.update(data, { transaction });
  }
}

module.exports = new AngsuranRepository();
