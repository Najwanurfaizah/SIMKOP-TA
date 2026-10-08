const { Transaksi } = require('../models');

class TransaksiRepository {
  async create(data, transaction = null) {
    return await Transaksi.create(data, { transaction });
  }
  async findByMidtransOrderId(orderId, transaction = null) {
    return await Transaksi.findOne({ where: { midtrans_order_id: orderId }, transaction });
  }

  async update(transaksi, data, transaction = null) {
    return await transaksi.update(data, { transaction });
  }
}

module.exports = new TransaksiRepository();
