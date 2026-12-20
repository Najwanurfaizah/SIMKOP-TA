const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Simpanan extends Model {
  static associate({ Anggota, Transaksi }) {
    Simpanan.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'RESTRICT' });
    Simpanan.hasMany(Transaksi, { foreignKey: 'simpanan_id', as: 'transaksi', onDelete: 'SET NULL' });
  }

  static async findPokokByAnggotaAndStatus(anggotaId, status, transaction = null) {
    return Simpanan.findOne({
      where: { anggota_id: anggotaId, jenis: 'pokok', status },
      transaction
    });
  }

  static async findWajibByAnggotaAndStatus(anggotaId, status, transaction = null) {
    return Simpanan.findOne({
      where: { anggota_id: anggotaId, jenis: 'wajib', status },
      order: [['created_at', 'DESC']],
      transaction
    });
  }

  static async findWajibByAnggotaAndPeriode(anggotaId, periode, transaction = null) {
    return Simpanan.findOne({
      where: { anggota_id: anggotaId, jenis: 'wajib', periode },
      transaction
    });
  }

  isLunas() {
    return this.status === 'lunas';
  }

  async markLunas(paidAt = new Date(), keterangan = undefined, transaction = null) {
    const payload = { status: 'lunas', tanggal_pembayaran: paidAt };
    if (keterangan !== undefined) payload.keterangan = keterangan;
    return this.update(payload, { transaction });
  }
}

Simpanan.init({
  simpanan_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  jenis: { type: DataTypes.ENUM('pokok', 'wajib'), allowNull: false },
  jumlah: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  periode: { type: DataTypes.STRING(7) },
  due_date: { type: DataTypes.DATEONLY },
  status: { type: DataTypes.ENUM('belum_bayar', 'pending', 'lunas', 'gagal'), defaultValue: 'belum_bayar' },
  tanggal_pembayaran: { type: DataTypes.DATE },
  keterangan: { type: DataTypes.TEXT },
  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.simpanan_id; } }
}, {
  sequelize,
  modelName: 'Simpanan',
  tableName: 'simpanan',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Simpanan;
