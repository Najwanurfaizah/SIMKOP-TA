const { Anggota, User } = require('../models');

class AnggotaRepository {
  async findByNipNik(nipNik, transaction = null) {
    return await Anggota.findOne({
      where: { nip_nik: nipNik },
      include: [{ association: 'user', include: [{ association: 'userRole' }] }],
      transaction
    });
  }

  async findByNoAnggota(noAnggota, transaction = null) {
    return await Anggota.findOne({
      where: { no_anggota: noAnggota },
      transaction
    });
  }

  async findByUserId(userId, transaction = null) {
    return await Anggota.findOne({
      where: { user_id: userId },
      include: [
        { 
          association: 'pendaftaran', 
          include: [{ association: 'dokumen' }] 
        }
      ],
      transaction
    });
  }

  async findById(anggotaId, transaction = null) {
    return await Anggota.findByPk(anggotaId, {
      include: [{ association: 'user', include: [{ association: 'userRole' }] }],
      transaction
    });
  }

  async create(data, transaction = null) {
    return await Anggota.create(data, { transaction });
  }

  async update(anggota, data, transaction = null) {
    return await anggota.update(data, { transaction });
  }
}

module.exports = new AnggotaRepository();
