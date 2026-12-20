const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Anggota extends Model {
  static associate({ User, Pendaftaran, AktivasiAkun, Simpanan, Pinjaman, Angsuran, PengunduranDiri }) {
    Anggota.belongsTo(User, { foreignKey: 'user_id', as: 'user', onDelete: 'SET NULL' });
    Anggota.hasOne(Pendaftaran, { foreignKey: 'anggota_id', as: 'pendaftaran', onDelete: 'RESTRICT' });
    Anggota.hasMany(AktivasiAkun, { foreignKey: 'anggota_id', as: 'aktivasi_akun', onDelete: 'CASCADE' });
    Anggota.hasMany(Simpanan, { foreignKey: 'anggota_id', as: 'simpanan', onDelete: 'RESTRICT' });
    Anggota.hasMany(Pinjaman, { foreignKey: 'anggota_id', as: 'pinjaman', onDelete: 'RESTRICT' });
    Anggota.hasMany(Angsuran, { foreignKey: 'anggota_id', as: 'angsuran_anggota', onDelete: 'RESTRICT' });
    Anggota.hasMany(PengunduranDiri, { foreignKey: 'anggota_id', as: 'pengunduran_diri', onDelete: 'RESTRICT' });
  }

  static async findByNipNik(nipNik, transaction = null) {
    return Anggota.findOne({
      where: { nip_nik: nipNik },
      include: [{ association: 'user', include: [{ association: 'userRole' }] }],
      transaction
    });
  }

  static async findByNipNikWithSecret(nipNik, transaction = null) {
    const User = Anggota.sequelize.models.User;
    return Anggota.findOne({
      where: { nip_nik: nipNik },
      include: [{
        model: User.scope('withSecret'),
        as: 'user',
        include: [{ association: 'userRole' }]
      }],
      transaction
    });
  }

  static async findByNoAnggota(noAnggota, transaction = null) {
    return Anggota.findOne({
      where: { no_anggota: noAnggota },
      transaction
    });
  }

  static async findByUserId(userId, transaction = null) {
    return Anggota.findOne({
      where: { user_id: userId },
      include: [{
        association: 'pendaftaran',
        include: [{ association: 'dokumen' }]
      }],
      transaction
    });
  }

  isAktif() {
    return this.status_keanggotaan === 'aktif';
  }

  isPns() {
    return this.status_kepegawaian === 'pns';
  }

  getMaxPlafonDanTenor() {
    const isPns = this.isPns();
    return {
      maxPlafon: isPns ? 40000000 : 20000000,
      maxTenor: isPns ? 40 : 30
    };
  }

  generateNoAnggota() {
    return `A${String(this.anggota_id).padStart(4, '0')}`;
  }
}

Anggota.init({
  anggota_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, unique: true },
  no_anggota: { type: DataTypes.STRING(50), unique: true },
  nip_nik: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  nama_lengkap: { type: DataTypes.STRING(150), allowNull: false },
  tempat_lahir: { type: DataTypes.STRING(100) },
  tanggal_lahir: { type: DataTypes.DATEONLY },
  jenis_kelamin: { type: DataTypes.ENUM('L', 'P') },
  alamat: { type: DataTypes.TEXT },
  no_hp: { type: DataTypes.STRING(20) },
  status_kepegawaian: { type: DataTypes.ENUM('pns', 'non_pns'), allowNull: false },
  unit_kerja: { type: DataTypes.STRING(150) },
  jabatan: { type: DataTypes.STRING(100) },
  pangkat_golongan: { type: DataTypes.STRING(100) },
  no_rekening: { type: DataTypes.STRING(50) },
  bank: { type: DataTypes.STRING(100) },
  status_keanggotaan: {
    type: DataTypes.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'aktif', 'ditolak', 'mengundurkan_diri', 'nonaktif'),
    defaultValue: 'menunggu_pembayaran'
  },
  tanggal_daftar: { type: DataTypes.DATEONLY },
  tanggal_bergabung: { type: DataTypes.DATEONLY },
  tanggal_keluar: { type: DataTypes.DATEONLY },
  // Compatibility virtual fields for frontend
  id: {
    type: DataTypes.VIRTUAL,
    get() { return this.anggota_id; }
  },
  foto: {
    type: DataTypes.VIRTUAL,
    get() { return this.user ? this.user.foto_profil : null; }
  }
}, {
  sequelize,
  modelName: 'Anggota',
  tableName: 'anggota',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Anggota;
