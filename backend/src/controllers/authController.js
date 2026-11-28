const authService = require('../services/authService');
const userRepository = require('../repositories/userRepository');
const { logActivity } = require('../services/activityLogService');

const publicUser = (user, anggota = null) => {
  const member = anggota || user.anggota || null;
  return {
    user_id: user.user_id,
    id: user.user_id,
    email: user.email,
    nama_lengkap: user.nama_lengkap || member?.nama_lengkap || (user.role_id === 2 ? 'Bendahara Koperasi' : (user.role_id === 3 ? 'Ketua Koperasi' : (user.userRole?.nama_role?.toLowerCase() === 'admin' || user.role_id === 4 ? 'Administrator SIMKOP' : null))),
    no_hp: user.no_hp || member?.no_hp || null,
    foto_profil: user.foto_profil || null,
    role_id: user.role_id,
    role: user.userRole?.nama_role?.toLowerCase(),
    is_active: user.is_active,
    is_email_verified: !!user.email_verified_at,
    status_keanggotaan: member?.status_keanggotaan || null,
    status_kepegawaian: member?.status_kepegawaian || null,
    no_anggota: member?.no_anggota || null,
    nip_nik: member?.nip_nik || null,
    tanggal_bergabung: member?.tanggal_bergabung || null,
    anggota: member ? {
      anggota_id: member.anggota_id,
      id: member.anggota_id,
      no_anggota: member.no_anggota,
      nip_nik: member.nip_nik,
      nama_lengkap: member.nama_lengkap,
      status_keanggotaan: member.status_keanggotaan,
      status_kepegawaian: member.status_kepegawaian,
      tanggal_bergabung: member.tanggal_bergabung,
      tanggal_daftar: member.tanggal_daftar,
      bank: member.bank,
      no_rekening: member.no_rekening
    } : null
  };
};

exports.register = async (req, res) => {
  try {
    const result = await authService.register(req.body);
    await logActivity({
      req,
      userId: result.user.user_id,
      activityType: 'REGISTER',
      description: `Registrasi calon anggota baru (${result.anggota.nama_lengkap} / ${result.anggota.nip_nik})`,
      referenceType: 'anggota',
      referenceId: result.anggota.anggota_id
    });
    return res.status(201).json({
      message: result.email_sent 
        ? 'Registrasi berhasil. Silakan verifikasi email Anda terlebih dahulu.'
        : 'Registrasi berhasil, tetapi email verifikasi gagal dikirim. Silakan gunakan fitur kirim ulang verifikasi.',
      email_sent: result.email_sent,
      user: {
        user_id: result.user.user_id,
        nip_nik: result.anggota.nip_nik,
        email: result.user.email
      },
      token: result.token,
      tracking_token: result.tracking_token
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
    await logActivity({
      req,
      userId: result.user.user_id,
      activityType: 'LOGIN',
      description: `Login berhasil (${result.user.email || identifier})`,
      referenceType: 'users',
      referenceId: result.user.user_id
    });
    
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
    const userId = req.user.user_id;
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
    const userId = req.user.user_id;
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

exports.changePassword = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(userId, currentPassword, newPassword);
    return res.json({ message: 'Password berhasil diubah.' });
  } catch (error) {
    console.error('Change password error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.aktivasiAkun = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;
    const result = await authService.aktivasiAkun(token, password);
    return res.json(result);
  } catch (error) {
    console.error('Aktivasi akun error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    return res.status(500).json({ message: 'Terjadi kesalahan server saat aktivasi akun.' });
  }
};
