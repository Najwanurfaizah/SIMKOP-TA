const { DataTypes, Model, Op } = require('sequelize');
const sequelize = require('../config/database');

class Pendaftaran extends Model {
  static associate({ User, Anggota, Dokumen }) {
    Pendaftaran.belongsTo(User, { foreignKey: 'user_id', as: 'pembuat', onDelete: 'RESTRICT' });
    Pendaftaran.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });
    Pendaftaran.hasOne(Dokumen, { foreignKey: 'pendaftaran_id', as: 'dokumen', onDelete: 'CASCADE' });
    Pendaftaran.belongsTo(User, { foreignKey: 'diverifikasi_oleh', as: 'verifier', onDelete: 'SET NULL' });
  }

  static async findByAnggotaId(anggotaId, transaction = null) {
    return Pendaftaran.findOne({
      where: { anggota_id: anggotaId },
      include: [{ association: 'dokumen' }],
      transaction
    });
  }

  static async findByIdWithDetails(pendaftaranId, transaction = null) {
    const { Simpanan, Transaksi } = Pendaftaran.sequelize.models;
    return Pendaftaran.findByPk(pendaftaranId, {
      include: [
        {
          association: 'anggota',
          include: [
            { association: 'user' },
            {
              model: Simpanan,
              as: 'simpanan',
              required: false,
              include: [{ model: Transaksi, as: 'transaksi', required: false }]
            }
          ]
        },
        { association: 'dokumen' }
      ],
      transaction
    });
  }

  static async findByTrackingTokenHash(hash, transaction = null) {
    const { Simpanan, Transaksi } = Pendaftaran.sequelize.models;
    return Pendaftaran.findOne({
      where: {
        tracking_token_hash: hash,
        tracking_token_expires_at: { [Op.gt]: new Date() }
      },
      include: [
        {
          association: 'anggota',
          include: [
            { association: 'user' },
            {
              model: Simpanan,
              as: 'simpanan',
              required: false,
              include: [{ model: Transaksi, as: 'transaksi', required: false }]
            }
          ]
        },
        { association: 'dokumen' }
      ],
      transaction
    });
  }

  static async findByIdentifier(identifier, transaction = null) {
    const cleanId = String(identifier || '').trim();
    if (!cleanId) return null;

    if (cleanId.includes('@')) {
      const { User } = Pendaftaran.sequelize.models;
      const user = await User.findOne({ where: { email: cleanId.toLowerCase() }, transaction });
      if (!user) return null;
      return Pendaftaran.findOne({
        where: { user_id: user.user_id },
        include: [
          { association: 'anggota', include: [{ association: 'user' }] },
          { association: 'dokumen' }
        ],
        transaction
      });
    }

    return Pendaftaran.findOne({
      where: { nip_nik: cleanId },
      include: [
        { association: 'anggota', include: [{ association: 'user' }] },
        { association: 'dokumen' }
      ],
      transaction
    });
  }

  isMenungguPembayaran() {
    return this.status_pendaftaran === 'menunggu_pembayaran';
  }

  isMenungguVerifikasi() {
    return this.status_pendaftaran === 'menunggu_verifikasi';
  }

  async markMenungguVerifikasi(transaction = null) {
    return this.update({ status_pendaftaran: 'menunggu_verifikasi' }, { transaction });
  }

  async markPerluPerbaikan(catatan, transaction = null) {
    return this.update({
      status_pendaftaran: 'perlu_perbaikan',
      catatan_verifikasi: catatan
    }, { transaction });
  }

  async markDisetujui(verifierId, transaction = null) {
    return this.update({
      status_pendaftaran: 'disetujui',
      diverifikasi_oleh: verifierId,
      tanggal_verifikasi: new Date()
    }, { transaction });
  }
}

Pendaftaran.init({
  pendaftaran_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  nip_nik: { type: DataTypes.STRING(50), allowNull: false },
  nama_lengkap: { type: DataTypes.STRING(150), allowNull: false },
  jenis_kelamin: { type: DataTypes.ENUM('L', 'P'), allowNull: true },
  tempat_lahir: { type: DataTypes.STRING(100) },
  tanggal_lahir: { type: DataTypes.DATEONLY },
  alamat: { type: DataTypes.TEXT },
  no_hp: { type: DataTypes.STRING(20) },
  unit_kerja: { type: DataTypes.STRING(150) },
  jabatan: { type: DataTypes.STRING(100) },
  pangkat_golongan: { type: DataTypes.STRING(100) },
  status_kepegawaian: { type: DataTypes.ENUM('pns', 'non_pns'), allowNull: false },
  status_pendaftaran: {
    type: DataTypes.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'perlu_perbaikan', 'disetujui', 'ditolak'),
    defaultValue: 'menunggu_pembayaran'
  },
  catatan_verifikasi: { type: DataTypes.TEXT },
  diverifikasi_oleh: { type: DataTypes.INTEGER },
  tanggal_verifikasi: { type: DataTypes.DATE },
  submitted_at: { type: DataTypes.DATE },
  tracking_token_hash: { type: DataTypes.STRING(64) },
  tracking_token_expires_at: { type: DataTypes.DATE },
  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pendaftaran_id; } },
  status: { type: DataTypes.VIRTUAL, get() { return this.status_pendaftaran; } }
}, {
  sequelize,
  modelName: 'Pendaftaran',
  tableName: 'pendaftaran_anggota',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pendaftaran;
