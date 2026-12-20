const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class PengunduranDiri extends Model {
  static associate({ Anggota, User }) {
    PengunduranDiri.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });
    PengunduranDiri.belongsTo(User, { foreignKey: 'disetujui_oleh', as: 'processor', onDelete: 'SET NULL' });
  }

  canProcess() {
    return this.status === 'diajukan' || this.status === 'ditinjau';
  }

  async approve(processorId, catatan, transaction = null) {
    return this.update({
      status: 'disetujui',
      disetujui_oleh: processorId,
      tanggal_persetujuan: new Date(),
      catatan
    }, { transaction });
  }

  async reject(processorId, catatan, transaction = null) {
    return this.update({
      status: 'ditolak',
      disetujui_oleh: processorId,
      catatan
    }, { transaction });
  }

  async setBuktiTransfer(filename, transaction = null) {
    return this.update({ bukti_transfer: filename }, { transaction });
  }
}

PengunduranDiri.init({
  pengunduran_diri_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  alasan: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.ENUM('diajukan', 'ditinjau', 'disetujui', 'ditolak'), defaultValue: 'diajukan' },
  tanggal_pengajuan: { type: DataTypes.DATE },
  tanggal_persetujuan: { type: DataTypes.DATE },
  disetujui_oleh: { type: DataTypes.INTEGER },
  catatan: { type: DataTypes.TEXT },
  bank_pengembalian: { type: DataTypes.STRING(100) },
  no_rekening_pengembalian: { type: DataTypes.STRING(50) },
  bukti_transfer: { type: DataTypes.STRING(255) },
  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pengunduran_diri_id; } }
}, {
  sequelize,
  modelName: 'PengunduranDiri',
  tableName: 'pengunduran_diri',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = PengunduranDiri;
