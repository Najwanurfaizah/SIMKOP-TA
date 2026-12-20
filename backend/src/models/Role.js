const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Role extends Model {
  static associate({ User }) {
    Role.hasMany(User, { foreignKey: 'role_id', as: 'users', onDelete: 'RESTRICT' });
  }

  static async findByName(namaRole, transaction = null) {
    return Role.findOne({
      where: { nama_role: String(namaRole || '').toUpperCase() },
      transaction
    });
  }
}

Role.init({
  role_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nama_role: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  deskripsi: { type: DataTypes.STRING(255) }
}, {
  sequelize,
  modelName: 'Role',
  tableName: 'roles',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Role;
