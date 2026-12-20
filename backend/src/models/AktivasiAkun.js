const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class AktivasiAkun extends Model {
  static associate({ Anggota }) {
    AktivasiAkun.belongsTo(Anggota, { foreignKey: 'anggota_id', as: 'anggota', onDelete: 'CASCADE' });
  }

  isExpired() {
    return !this.expires_at || new Date() > new Date(this.expires_at);
  }

  isAktif() {
    return this.status === 'aktif' && !this.isExpired();
  }

  async markDigunakan(transaction = null) {
    return this.update({
      status: 'digunakan',
      used_at: new Date()
    }, { transaction });
  }
}

AktivasiAkun.init({
  aktivasi_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  token_hash: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  used_at: { type: DataTypes.DATE },
  status: { type: DataTypes.ENUM('aktif', 'digunakan', 'kadaluarsa'), defaultValue: 'aktif' }
}, {
  sequelize,
  modelName: 'AktivasiAkun',
  tableName: 'aktivasi_akun',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = AktivasiAkun;
