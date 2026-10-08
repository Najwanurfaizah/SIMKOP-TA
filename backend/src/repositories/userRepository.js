const { User, Role } = require('../models');

class UserRepository {
  async findByEmail(email, transaction = null) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    return await User.findOne({
      where: { email: normalizedEmail },
      include: [{ association: 'userRole' }, { association: 'anggota' }],
      transaction
    });
  }

  async findById(userId, transaction = null) {
    return await User.findByPk(userId, {
      include: [{ association: 'userRole' }, { association: 'anggota' }],
      transaction
    });
  }

  async findByVerificationToken(tokenHash, transaction = null) {
    return await User.findOne({
      where: { email_verification_token_hash: tokenHash },
      transaction
    });
  }

  async findByResetToken(tokenHash, transaction = null) {
    return await User.findOne({
      where: { reset_password_token_hash: tokenHash },
      transaction
    });
  }

  async create(data, transaction = null) {
    return await User.create(data, { transaction });
  }

  async update(user, data, transaction = null) {
    return await user.update(data, { transaction });
  }
}

module.exports = new UserRepository();
