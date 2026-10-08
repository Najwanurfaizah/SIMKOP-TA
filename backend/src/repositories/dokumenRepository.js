const { Dokumen } = require('../models');

class DokumenRepository {
  async findByPendaftaranId(pendaftaranId, transaction = null) {
    return await Dokumen.findOne({
      where: { pendaftaran_id: pendaftaranId },
      transaction
    });
  }

  async create(data, transaction = null) {
    return await Dokumen.create(data, { transaction });
  }

  async update(dokumen, data, transaction = null) {
    return await dokumen.update(data, { transaction });
  }
}

module.exports = new DokumenRepository();
