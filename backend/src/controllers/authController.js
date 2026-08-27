const authService = require('../services/authService');
const userRepository = require('../repositories/userRepository');

const publicUser = (user, anggota = null) => ({
  user_id: user.user_id,
  id: user.user_id,
  email: user.email,
  role_id: user.role_id,
  role: user.userRole?.nama_role?.toLowerCase(),
  is_active: user.is_active,
  is_email_verified: !!user.email_verified_at,
  status_keanggotaan: anggota?.status_keanggotaan || null,
  no_anggota: anggota?.no_anggota || null,
  nip_nik: anggota?.nip_nik || null
});

exports.register = async (req, res) => {
  try {
    const result = await authService.register(req.body);
    return res.status(201).json({
      message: result.email_sent 
        ? 'Registrasi berhasil. Silakan verifikasi email Anda terlebih dahulu.'
        : 'Registrasi berhasil, tetapi email verifikasi gagal dikirim. Silakan gunakan fitur kirim ulang verifikasi.',
      email_sent: result.email_sent,
      user: {
        user_id: result.user.user_id,
        nip_nik: result.anggota.nip_nik,
        email: result.user.email
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('CONFLICT:')) {
      return res.status(409).json({ message: error.message.replace('CONFLICT: ', '') });
    }
    return res.status(500).json({ message: 'Terjadi kesalahan server saat registrasi.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { identifier, password } = req.body;
    const result = await authService.login(identifier, password);
    
    return res.json({
      message: 'Login berhasil.',
      token: result.token,
      user: publicUser(result.user, result.anggota)
    });
  } catch (error) {
    console.error('Login error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('UNAUTHORIZED:')) {
      return res.status(401).json({ message: error.message.replace('UNAUTHORIZED: ', '') });
    }
    if (error.message.startsWith('FORBIDDEN:')) {
      return res.status(403).json({ message: error.message.replace('FORBIDDEN: ', '') });
    }
    return res.status(500).json({ message: 'Terjadi kesalahan server saat login.' });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;
    await authService.verifyEmail(token);
    return res.json({
      message: 'Email berhasil diverifikasi. Silakan lanjutkan pembayaran Simpanan Pokok.'
    });
  } catch (error) {
    console.error('Verify email error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    return res.status(500).json({ message: 'Terjadi kesalahan server saat verifikasi email.' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const user = await userRepository.findById(userId);

    if (!user) {
      return res.status(404).json({ message: 'User tidak ditemukan.' });
    }

    return res.json({
      user: publicUser(user, user.anggota)
    });
  } catch (error) {
    console.error('Get me error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.resendVerification = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    await authService.resendVerification(userId);
    return res.json({ message: 'Email verifikasi berhasil dikirim ulang.' });
  } catch (error) {
    console.error('Resend verification error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    await authService.forgotPassword(email);
    return res.json({ message: 'Jika email terdaftar, tautan reset password akan dikirim.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.json({ message: 'Jika email terdaftar, tautan reset password akan dikirim.' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;
    await authService.resetPassword(token, password);
    return res.json({ message: 'Password berhasil diubah. Silakan login kembali.' });
  } catch (error) {
    console.error('Reset password error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
