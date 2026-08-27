const { Simpanan } = require('../models');

class SimpananRepository {
  async findPokokByAnggotaIdAndStatus(anggotaId, status, transaction = null) {
    return await Simpanan.findOne({
      where: { anggota_id: anggotaId, jenis: 'pokok', status },
      transaction
    });
  }

  async create(data, transaction = null) {
    return await Simpanan.create(data, { transaction });
  }
}

module.exports = new SimpananRepository();
