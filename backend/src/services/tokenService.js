const crypto = require('crypto');
const jwt = require('jsonwebtoken');

class TokenService {
  hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  generateRandomToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  generateVerificationExpiresAt() {
    return new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  }

  generateResetExpiresAt() {
    return new Date(Date.now() + 60 * 60 * 1000); // 1 hour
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
}

module.exports = new TokenService();
