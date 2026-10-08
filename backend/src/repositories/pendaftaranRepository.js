const { Pendaftaran, Anggota, User, Simpanan, Transaksi } = require('../models');

class PendaftaranRepository {
  async findByAnggotaId(anggotaId, transaction = null) {
    return await Pendaftaran.findOne({
      where: { anggota_id: anggotaId },
      transaction
    });
  }

  async findAll(options = {}, transaction = null) {
    return await Pendaftaran.findAll({
      ...options,
      transaction
    });
  }

  async findByIdWithDetails(pendaftaranId, transaction = null) {
    return await Pendaftaran.findByPk(pendaftaranId, {
      include: [
        {
          association: 'anggota',
          include: [
            { association: 'user' },
            { 
              model: Simpanan, 
              as: 'simpanan', 
              where: { jenis: 'pokok' }, 
              required: false,
              include: [
                { model: Transaksi, as: 'transaksi', required: false }
              ]
            }
          ]
        },
        { association: 'dokumen' }
      ],
      transaction
    });
  }

  async create(data, transaction = null) {
    return await Pendaftaran.create(data, { transaction });
  }

  async update(pendaftaran, data, transaction = null) {
    return await pendaftaran.update(data, { transaction });
  }
}

module.exports = new PendaftaranRepository();
