const jwt = require('jsonwebtoken');
const { User } = require('../models');

// Verify JWT Token
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Akses ditolak. Token tidak ditemukan.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findByPk(decoded.user_id, {
      include: [{ association: 'userRole' }]
    });

    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Akses ditolak. Akun tidak valid.' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token telah kedaluwarsa.' });
    }
    return res.status(401).json({ message: 'Token tidak valid.' });
  }
};

// Check Role
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses ke fitur ini.' });
    }
    next();
  };
};

// Require Email Verified
const requireEmailVerified = (req, res, next) => {
  if (!req.user.is_email_verified) {
    return res.status(403).json({ 
      message: 'Email belum diverifikasi. Silakan verifikasi email Anda terlebih dahulu.',
      needVerification: true 
    });
  }
  next();
};

module.exports = { authenticate, authorize, requireEmailVerified };
