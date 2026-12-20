const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Transaksi extends Model {
  static associate({ User, Simpanan }) {
    Transaksi.belongsTo(User, { foreignKey: 'user_id', as: 'user', onDelete: 'RESTRICT' });
    Transaksi.belongsTo(Simpanan, { foreignKey: 'simpanan_id', as: 'simpanan', onDelete: 'SET NULL' });
  }

  static async findByOrderId(orderId, transaction = null) {
    return Transaksi.findOne({
      where: { midtrans_order_id: orderId },
      transaction
    });
  }

  isFinal() {
    return ['settlement', 'deny', 'cancel', 'expire', 'failure'].includes(this.status);
  }

  toPublicJSON(isPengurus = false) {
    const plain = this.toJSON();
    if (!isPengurus) {
      delete plain.raw_response;
    }
    return plain;
  }
}

Transaksi.init({
  transaksi_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  simpanan_id: { type: DataTypes.INTEGER },
  tipe: { type: DataTypes.ENUM('simpanan_pokok', 'simpanan_wajib'), allowNull: false },
  jumlah: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  midtrans_order_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  midtrans_transaction_id: { type: DataTypes.STRING(100) },
  payment_type: { type: DataTypes.STRING(50) },
  transaction_status: { type: DataTypes.STRING(50) },
  fraud_status: { type: DataTypes.STRING(50) },
  status_code: { type: DataTypes.STRING(10) },
  snap_token: { type: DataTypes.TEXT },
  redirect_url: { type: DataTypes.TEXT },
  status: { type: DataTypes.ENUM('pending', 'settlement', 'expire', 'cancel', 'deny', 'failure'), defaultValue: 'pending' },
  paid_at: { type: DataTypes.DATE },
  raw_response: { type: DataTypes.TEXT },
  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.transaksi_id; } },
  order_id: { type: DataTypes.VIRTUAL, get() { return this.midtrans_order_id; } }
}, {
  sequelize,
  modelName: 'Transaksi',
  tableName: 'transaksi',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Transaksi;
