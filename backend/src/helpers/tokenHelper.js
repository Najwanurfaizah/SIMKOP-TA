const crypto = require('crypto');
const jwt = require('jsonwebtoken');

class TokenHelper {
  hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  generateRandomToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  generateVerificationExpiresAt() {
    return new Date(Date.now() + 24 * 60 * 60 * 1000);
  }

  generateResetExpiresAt() {
    return new Date(Date.now() + 60 * 60 * 1000);
  }

  generateJWT(user) {
    return jwt.sign(
      {
        user_id: user.user_id,
        role_id: user.role_id
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '1d'
      }
    );
  }

  verifyJWT(token) {
    return jwt.verify(token, process.env.JWT_SECRET);
  }
}

const tokenHelper = new TokenHelper();
tokenHelper.TokenHelper = TokenHelper;

module.exports = tokenHelper;
