const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  user_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  role_id: { type: DataTypes.INTEGER, allowNull: false },
  email: { type: DataTypes.STRING(100), allowNull: true, unique: true, validate: { isEmail: true } },
  password: { type: DataTypes.STRING(255), allowNull: false },
  nama_lengkap: { type: DataTypes.STRING(150) },
  no_hp: { type: DataTypes.STRING(20) },
  foto_profil: { type: DataTypes.STRING(255) },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  email_verified_at: { type: DataTypes.DATE },
  email_verification_token_hash: { type: DataTypes.STRING(64) },
  email_verification_expires_at: { type: DataTypes.DATE },
  reset_password_token_hash: { type: DataTypes.STRING(64) },
  reset_password_expires_at: { type: DataTypes.DATE },
  last_login: { type: DataTypes.DATE },
  // Compatibility virtual fields for frontend
  role: {
    type: DataTypes.VIRTUAL,
    get() {
      // Must eager load 'Role' alias as 'userRole' or similar
      return this.userRole ? this.userRole.nama_role.toLowerCase() : undefined;
    }
  },
  id: {
    type: DataTypes.VIRTUAL,
    get() { return this.user_id; }
  },
  is_email_verified: {
    type: DataTypes.VIRTUAL,
    get() { return !!this.email_verified_at; }
  }
}, {
  tableName: 'users',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = User;