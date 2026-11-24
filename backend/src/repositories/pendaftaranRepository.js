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

  async findByTrackingTokenHash(hash, transaction = null) {
    const { Op } = require('sequelize');
    return await Pendaftaran.findOne({
      where: {
        tracking_token_hash: hash,
        tracking_token_expires_at: {
          [Op.gt]: new Date()
        }
      },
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

  async findByIdentifier(identifier, transaction = null) {
    const cleanId = String(identifier || '').trim();
    if (!cleanId) return null;

    if (cleanId.includes('@')) {
      const user = await User.findOne({ where: { email: cleanId.toLowerCase() }, transaction });
      if (!user) return null;
      return await Pendaftaran.findOne({
        where: { user_id: user.user_id },
        include: [
          { association: 'anggota', include: [{ association: 'user' }] },
          { association: 'dokumen' }
        ],
        transaction
      });
    } else {
      return await Pendaftaran.findOne({
        where: { nip_nik: cleanId },
        include: [
          { association: 'anggota', include: [{ association: 'user' }] },
          { association: 'dokumen' }
        ],
        transaction
      });
    }
  }

  async update(pendaftaran, data, transaction = null) {
    return await pendaftaran.update(data, { transaction });
  }
}

module.exports = new PendaftaranRepository();

