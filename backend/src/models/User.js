const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');
const passwordHelper = require('../helpers/passwordHelper');

class User extends Model {
  static associate({ Role, Anggota, Pendaftaran, Transaksi, Notifikasi, ActivityLog }) {
    User.belongsTo(Role, { foreignKey: 'role_id', as: 'userRole', onDelete: 'RESTRICT' });
    User.hasOne(Anggota, { foreignKey: 'user_id', as: 'anggota', onDelete: 'SET NULL' });
    User.hasMany(Pendaftaran, { foreignKey: 'user_id', as: 'pendaftaran_dibuat', onDelete: 'RESTRICT' });
    User.hasMany(Transaksi, { foreignKey: 'user_id', as: 'transaksi', onDelete: 'RESTRICT' });
    User.hasMany(Notifikasi, { foreignKey: 'user_id', as: 'notifikasi', onDelete: 'CASCADE' });
    User.hasMany(ActivityLog, { foreignKey: 'user_id', as: 'activity_log', onDelete: 'SET NULL' });
  }

  static async findByEmail(email, transaction = null) {
    return User.findOne({
      where: { email: String(email || '').trim().toLowerCase() },
      include: [
        { association: 'userRole' },
        { association: 'anggota', attributes: ['anggota_id', 'no_anggota', 'nip_nik', 'status_keanggotaan'] }
      ],
      transaction
    });
  }

  static async findByEmailWithSecret(email, transaction = null) {
    return User.scope('withSecret').findOne({
      where: { email: String(email || '').trim().toLowerCase() },
      include: [
        { association: 'userRole' },
        { association: 'anggota', attributes: ['anggota_id', 'no_anggota', 'nip_nik', 'status_keanggotaan'] }
      ],
      transaction
    });
  }

  static async findByIdWithDetails(userId, transaction = null) {
    return User.findByPk(userId, {
      include: [
        { association: 'userRole' },
        { association: 'anggota', attributes: ['anggota_id', 'no_anggota', 'nip_nik', 'status_keanggotaan'] }
      ],
      transaction
    });
  }

  static async findByIdWithSecret(userId, transaction = null) {
    return User.scope('withSecret').findByPk(userId, {
      include: [{ association: 'userRole' }],
      transaction
    });
  }

  static async findByVerificationToken(tokenHash, transaction = null) {
    return User.scope('withSecret').findOne({
      where: { email_verification_token_hash: tokenHash },
      transaction
    });
  }

  static async findByResetToken(tokenHash, transaction = null) {
    return User.scope('withSecret').findOne({
      where: { reset_password_token_hash: tokenHash },
      transaction
    });
  }

  async verifyPassword(plainPassword) {
    return passwordHelper.compare(plainPassword, this.password);
  }

  isOnboardingCalon(statusAnggota) {
    const roleName = this.userRole?.nama_role?.toLowerCase();
    return roleName === 'anggota' && ['menunggu_pembayaran', 'menunggu_verifikasi'].includes(statusAnggota);
  }
}

User.init({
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
  sequelize,
  modelName: 'User',
  tableName: 'users',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  defaultScope: {
    attributes: {
      exclude: ['password', 'email_verification_token_hash', 'reset_password_token_hash']
    }
  },
  scopes: {
    withSecret: {
      attributes: {}
    }
  }
});

module.exports = User;
