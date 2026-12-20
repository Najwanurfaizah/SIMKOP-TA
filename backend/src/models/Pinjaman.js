const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Pinjaman extends Model {
  static associate({ Anggota, User, Pencairan, Angsuran }) {
    Pinjaman.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });
    Pinjaman.belongsTo(User, { foreignKey: 'reviewed_by', as: 'reviewer', onDelete: 'SET NULL' });
    Pinjaman.belongsTo(User, { foreignKey: 'approved_by', as: 'approver', onDelete: 'SET NULL' });
    Pinjaman.belongsTo(User, { foreignKey: 'rejected_by', as: 'rejector', onDelete: 'SET NULL' });
    Pinjaman.belongsTo(Pinjaman, { foreignKey: 'pinjaman_sebelumnya_id', as: 'pinjaman_sebelumnya', onDelete: 'RESTRICT' });
    Pinjaman.hasMany(Pinjaman, { foreignKey: 'pinjaman_sebelumnya_id', as: 'perpanjangan_pinjaman', onDelete: 'RESTRICT' });
    Pinjaman.hasOne(Pencairan, { foreignKey: 'pinjaman_id', as: 'pencairan', onDelete: 'RESTRICT' });
    Pinjaman.hasMany(Angsuran, { foreignKey: 'pinjaman_id', as: 'angsuran', onDelete: 'RESTRICT' });
  }

  canBeCancelled() {
    return ['diajukan', 'ditinjau'].includes(this.status);
  }

  canBeReviewed() {
    return this.status === 'diajukan';
  }

  canBeApprovedOrRejected() {
    return this.status === 'ditinjau';
  }

  canBeDisbursed() {
    return this.status === 'disetujui_ketua';
  }

  isPerpanjangan() {
    return this.jenis_pinjaman === 'perpanjangan' && Boolean(this.pinjaman_sebelumnya_id);
  }

  async review(reviewerId, { setuju, catatan }, transaction = null) {
    if (!setuju) {
      return this.update({
        status: 'ditolak_bendahara',
        reviewed_by: reviewerId,
        tanggal_review: new Date(),
        catatan_bendahara: catatan || null,
        rejected_by: reviewerId,
        catatan_penolakan: catatan || null
      }, { transaction });
    }
    return this.update({
      status: 'ditinjau',
      reviewed_by: reviewerId,
      tanggal_review: new Date(),
      catatan_bendahara: catatan || null
    }, { transaction });
  }

  async approve(approverId, catatan = null, transaction = null) {
    return this.update({
      status: 'disetujui_ketua',
      approved_by: approverId,
      tanggal_persetujuan: new Date(),
      catatan_ketua: catatan
    }, { transaction });
  }

  async reject(rejectorId, catatan = null, targetStatus = 'ditolak_ketua', transaction = null) {
    return this.update({
      status: targetStatus,
      rejected_by: rejectorId,
      catatan_penolakan: catatan
    }, { transaction });
  }

  async cancel(userId, catatan, transaction = null) {
    return this.update({
      status: 'dibatalkan',
      rejected_by: userId,
      catatan_penolakan: catatan
    }, { transaction });
  }

  async markSelesai(transaction = null) {
    return this.update({ status: 'selesai' }, { transaction });
  }
}

Pinjaman.init({
  pinjaman_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  nomor_pinjaman: { type: DataTypes.STRING(50), unique: true },
  jenis_pinjaman: { type: DataTypes.ENUM('pertama', 'berikutnya', 'perpanjangan'), allowNull: false },
  pinjaman_sebelumnya_id: { type: DataTypes.INTEGER, allowNull: true },
  jumlah_pinjaman: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  sisa_pinjaman_lama: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  dana_risiko: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  jumlah_ditransfer: { type: DataTypes.DECIMAL(15, 2), allowNull: true },
  tenor: { type: DataTypes.INTEGER, allowNull: false },
  tujuan: { type: DataTypes.TEXT, allowNull: false },
  status: {
    type: DataTypes.ENUM('diajukan', 'ditinjau', 'disetujui_ketua', 'ditolak_bendahara', 'ditolak_ketua', 'dicairkan', 'selesai', 'dibatalkan'),
    defaultValue: 'diajukan'
  },
  tanggal_pengajuan: { type: DataTypes.DATE },
  reviewed_by: { type: DataTypes.INTEGER },
  tanggal_review: { type: DataTypes.DATE },
  catatan_bendahara: { type: DataTypes.TEXT },
  approved_by: { type: DataTypes.INTEGER },
  tanggal_persetujuan: { type: DataTypes.DATE },
  catatan_ketua: { type: DataTypes.TEXT },
  rejected_by: { type: DataTypes.INTEGER },
  catatan_penolakan: { type: DataTypes.TEXT },
  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pinjaman_id; } }
}, {
  sequelize,
  modelName: 'Pinjaman',
  tableName: 'pinjaman',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pinjaman;
