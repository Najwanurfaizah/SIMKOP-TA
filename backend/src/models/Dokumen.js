const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Dokumen extends Model {
  static associate({ Pendaftaran }) {
    Dokumen.belongsTo(Pendaftaran, { foreignKey: 'pendaftaran_id', as: 'pendaftaran', onDelete: 'CASCADE' });
  }

  static async findByPendaftaranId(pendaftaranId, transaction = null) {
    return Dokumen.findOne({
      where: { pendaftaran_id: pendaftaranId },
      transaction
    });
  }

  isWajibLengkap() {
    return Boolean(this.foto_ktp && this.dokumen_sk_kerja);
  }
}

Dokumen.init({
  dokumen_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pendaftaran_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  foto_ktp: { type: DataTypes.STRING(255) },
  pas_foto: { type: DataTypes.STRING(255) },
  dokumen_sk_kerja: { type: DataTypes.STRING(255) },
  dokumen_pendukung: { type: DataTypes.STRING(255) }
}, {
  sequelize,
  modelName: 'Dokumen',
  tableName: 'dokumen',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Dokumen;
