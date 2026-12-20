const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Angsuran extends Model {
  static associate({ Pinjaman, Anggota }) {
    Angsuran.belongsTo(Pinjaman, { foreignKey: 'pinjaman_id', as: 'pinjaman', onDelete: 'RESTRICT' });
    Angsuran.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota_angsuran', onDelete: 'RESTRICT' });
  }

  isLunas() {
    return this.status === 'lunas';
  }

  isSebagian() {
    return this.status === 'sebagian' || parseFloat(this.jumlah_dibayar || 0) > 0;
  }

  async markLunas(tanggalBayar = new Date(), keterangan = undefined, transaction = null) {
    const payload = { status: 'lunas', tanggal_bayar: tanggalBayar };
    if (keterangan !== undefined) payload.keterangan = keterangan;
    return this.update(payload, { transaction });
  }
}

Angsuran.init({
  angsuran_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pinjaman_id: { type: DataTypes.INTEGER, allowNull: false },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  angsuran_ke: { type: DataTypes.INTEGER, allowNull: false },
  jumlah_pokok: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  jumlah_jasa: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  total_angsuran: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  jumlah_dibayar: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  jatuh_tempo: { type: DataTypes.DATEONLY },
  tanggal_bayar: { type: DataTypes.DATE },
  status: { type: DataTypes.ENUM('belum_bayar', 'pending', 'sebagian', 'lunas', 'terlambat'), defaultValue: 'belum_bayar' },
  denda: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  keterangan: { type: DataTypes.TEXT },
  metode_pembayaran: { type: DataTypes.ENUM('potongan_gaji', 'setoran_tunai', 'transfer_manual'), allowNull: true },
  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.angsuran_id; } }
}, {
  sequelize,
  modelName: 'Angsuran',
  tableName: 'angsuran',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Angsuran;
