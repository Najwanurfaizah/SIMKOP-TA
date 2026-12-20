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
      include: [
        { association: 'userRole' },
        { association: 'anggota', attributes: ['anggota_id', 'status_keanggotaan'] }
      ]
    });

    if (!user) {
      return res.status(401).json({ message: 'Akses ditolak. Akun tidak valid.' });
    }

    // Enforce is_active: blokir akun nonaktif agar JWT lama tidak bisa dipakai
    if (!user.is_active) {
      const roleName = user.userRole?.nama_role?.toLowerCase();
      const statusAnggota = user.anggota?.status_keanggotaan;
      const isCalonOnboarding =
        roleName === 'anggota' &&
        ['menunggu_pembayaran', 'menunggu_verifikasi'].includes(statusAnggota);

      const allowedOnboardingPaths = [
        '/api/auth/me',
        '/api/auth/resend-verification',
        '/api/pendaftaran',
        '/api/pembayaran'
      ];
      const reqPath = req.originalUrl || '';
      const isAllowedPath = allowedOnboardingPaths.some((p) => reqPath.startsWith(p));

      if (!isCalonOnboarding || !isAllowedPath) {
        return res.status(403).json({
          message: 'Akses ditolak. Akun Anda tidak aktif atau telah dinonaktifkan.'
        });
      }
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
