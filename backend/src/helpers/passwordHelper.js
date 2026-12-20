const bcrypt = require('bcryptjs');

class PasswordHelper {
  async hash(plainPassword, rounds = 10) {
    return bcrypt.hash(plainPassword, rounds);
  }

  async compare(plainPassword, hashedPassword) {
    return bcrypt.compare(plainPassword, hashedPassword);
  }
}

const passwordHelper = new PasswordHelper();
passwordHelper.PasswordHelper = PasswordHelper;

module.exports = passwordHelper;
