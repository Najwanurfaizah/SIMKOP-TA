const bcrypt = require('bcryptjs');
const sequelize = require('../config/database');
const userRepository = require('../repositories/userRepository');
const anggotaRepository = require('../repositories/anggotaRepository');
const roleRepository = require('../repositories/roleRepository');
const pendaftaranRepository = require('../repositories/pendaftaranRepository');
const dokumenRepository = require('../repositories/dokumenRepository');
const tokenService = require('./tokenService');
const emailService = require('./emailService');

class AuthService {
  async register(data) {
    const transaction = await sequelize.transaction();
    try {
      const {
        email, password, nama_lengkap, nip_nik, tempat_lahir,
        tanggal_lahir, jenis_kelamin, pangkat_golongan, alamat,
        no_hp, no_telepon, unit_kerja, jabatan, status_kepegawaian
      } = data;

      const normalizedEmail = String(email || '').trim().toLowerCase();
      const normalizedNipNik = String(nip_nik || '').trim();

      if (!normalizedEmail || !password || !nama_lengkap || !normalizedNipNik || !status_kepegawaian) {
        throw new Error('VALIDATION_ERROR: Email, password, nama lengkap, NIP/NIK, dan status kepegawaian wajib diisi.');
      }

      if (!['pns', 'non_pns'].includes(status_kepegawaian)) {
        throw new Error('VALIDATION_ERROR: Status kepegawaian harus pns atau non_pns.');
      }

      const existingEmail = await userRepository.findByEmail(normalizedEmail, transaction);
      const existingNik = await anggotaRepository.findByNipNik(normalizedNipNik, transaction);

      if (existingEmail) throw new Error('CONFLICT: Email sudah terdaftar.');
      if (existingNik) throw new Error('CONFLICT: NIP/NIK sudah terdaftar.');

      const roleAnggota = await roleRepository.findByName('ANGGOTA', transaction);
      if (!roleAnggota) throw new Error('SERVER_ERROR: Role ANGGOTA belum tersedia di database.');

      const passwordHash = await bcrypt.hash(password, 12);
      const rawVerificationToken = tokenService.generateRandomToken();
      const verificationTokenHash = tokenService.hashToken(rawVerificationToken);
      const verificationExpires = tokenService.generateVerificationExpiresAt();

      const user = await userRepository.create({
        role_id: roleAnggota.role_id,
        email: normalizedEmail,
        password: passwordHash,
        nama_lengkap,
        no_hp: no_hp || no_telepon || null,
        is_active: false,
        email_verified_at: null,
        email_verification_token_hash: verificationTokenHash,
        email_verification_expires_at: verificationExpires
      }, transaction);

      const anggota = await anggotaRepository.create({
        user_id: user.user_id,
        nip_nik: normalizedNipNik,
        nama_lengkap,
        tempat_lahir: tempat_lahir || null,
        tanggal_lahir: tanggal_lahir || null,
        jenis_kelamin: jenis_kelamin || null,
        alamat: alamat || null,
        no_hp: no_hp || no_telepon || null,
        status_kepegawaian,
        unit_kerja: unit_kerja || null,
        jabatan: jabatan || null,
        pangkat_golongan: pangkat_golongan || null,
        status_keanggotaan: 'menunggu_pembayaran',
        tanggal_daftar: new Date()
      }, transaction);

      const rawTrackingToken = tokenService.generateRandomToken();
      const trackingTokenHash = tokenService.hashToken(rawTrackingToken);
      const trackingTokenExpires = tokenService.generateVerificationExpiresAt();

      const pendaftaran = await pendaftaranRepository.create({
        user_id: user.user_id,
        anggota_id: anggota.anggota_id,
        nip_nik: anggota.nip_nik,
        nama_lengkap: anggota.nama_lengkap,
        jenis_kelamin: anggota.jenis_kelamin || null,
        tempat_lahir: anggota.tempat_lahir,
        tanggal_lahir: anggota.tanggal_lahir,
        alamat: anggota.alamat,
        no_hp: anggota.no_hp,
        unit_kerja: anggota.unit_kerja,
        jabatan: anggota.jabatan,
        pangkat_golongan: anggota.pangkat_golongan,
        status_kepegawaian: anggota.status_kepegawaian,
        status_pendaftaran: 'menunggu_pembayaran',
        submitted_at: new Date(),
        tracking_token_hash: trackingTokenHash,
        tracking_token_expires_at: trackingTokenExpires
      }, transaction);

      await transaction.commit();

      const sent = await emailService.sendVerificationEmail(normalizedEmail, rawVerificationToken);
      emailService.sendTrackingLinkEmail(normalizedEmail, rawTrackingToken, nama_lengkap)
        .catch(e => console.log('Tracking link email failed (ignored):', e.message));

      const token = tokenService.generateJWT(user);

      return {
        user,
        anggota,
        email_sent: sent,
        token,
        tracking_token: rawTrackingToken
      };
    } catch (error) {
      if (!transaction.finished) await transaction.rollback();
      throw error;
    }
  }

  async login(identifier, password) {
    const normalizedIdentifier = String(identifier || '').trim();

    if (!normalizedIdentifier || !password) {
      throw new Error('VALIDATION_ERROR: NIP/NIK/email dan password wajib diisi.');
    }

    let user = null;
    let anggota = null;

    if (normalizedIdentifier.includes('@')) {
      user = await userRepository.findByEmail(normalizedIdentifier.toLowerCase());
      anggota = user?.anggota || null;
    } else {
      anggota = await anggotaRepository.findByNipNik(normalizedIdentifier);
      user = anggota?.user || null;
    }

    if (!user) {
      throw new Error('UNAUTHORIZED: NIP/NIK atau password salah.');
    }

    if (!user.is_active && (!anggota || anggota.status_keanggotaan !== 'aktif')) {
      throw new Error('FORBIDDEN: Akun belum aktif atau telah dinonaktifkan.');
    }

    if (anggota && anggota.status_keanggotaan !== 'aktif') {
      throw new Error('FORBIDDEN: Keanggotaan Anda belum aktif.');
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      throw new Error('UNAUTHORIZED: NIP/NIK atau password salah.');
    }

    await userRepository.update(user, { last_login: new Date() });

    const token = tokenService.generateJWT(user);

    return {
      token,
      user,
      anggota
    };
  }

  async verifyEmail(token) {
    if (!token) throw new Error('VALIDATION_ERROR: Token verifikasi tidak ditemukan.');

    const tokenHash = tokenService.hashToken(token);
    const user = await userRepository.findByVerificationToken(tokenHash);

    if (!user) throw new Error('VALIDATION_ERROR: Token verifikasi tidak valid atau sudah digunakan.');

    if (!user.email_verification_expires_at || new Date() > user.email_verification_expires_at) {
      await userRepository.update(user, {
        email_verification_token_hash: null,
        email_verification_expires_at: null
      });
      throw new Error('VALIDATION_ERROR: Token verifikasi telah kedaluwarsa.');
    }

    await userRepository.update(user, {
      email_verified_at: new Date(),
      email_verification_token_hash: null,
      email_verification_expires_at: null
    });

    return true;
  }

  async resendVerification(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw new Error('NOT_FOUND: User tidak ditemukan.');
    if (!user.email) throw new Error('VALIDATION_ERROR: Email belum tersedia.');
    if (user.email_verified_at) throw new Error('VALIDATION_ERROR: Email sudah terverifikasi.');

    const rawToken = tokenService.generateRandomToken();

    await userRepository.update(user, {
      email_verification_token_hash: tokenService.hashToken(rawToken),
      email_verification_expires_at: tokenService.generateVerificationExpiresAt()
    });

    const sent = await emailService.sendVerificationEmail(user.email, rawToken);
    if (!sent) throw new Error('SERVER_ERROR: Gagal mengirim email verifikasi.');

    return true;
  }

  async forgotPassword(email) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) return true; // Generic success for security

    const user = await userRepository.findByEmail(normalizedEmail);
    if (!user) return true;

    const rawToken = tokenService.generateRandomToken();

    await userRepository.update(user, {
      reset_password_token_hash: tokenService.hashToken(rawToken),
      reset_password_expires_at: tokenService.generateResetExpiresAt()
    });

    await emailService.sendResetPasswordEmail(normalizedEmail, rawToken);
    return true;
  }

  async resetPassword(token, password) {
    if (!token || !password) throw new Error('VALIDATION_ERROR: Token dan password baru wajib diisi.');
    if (String(password).length < 8) throw new Error('VALIDATION_ERROR: Password minimal 8 karakter.');

    const tokenHash = tokenService.hashToken(token);
    const user = await userRepository.findByResetToken(tokenHash);

    if (!user) throw new Error('VALIDATION_ERROR: Token reset password tidak valid atau sudah digunakan.');
    if (!user.reset_password_expires_at || new Date() > user.reset_password_expires_at) {
      throw new Error('VALIDATION_ERROR: Token reset password telah kedaluwarsa.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await userRepository.update(user, {
      password: passwordHash,
      reset_password_token_hash: null,
      reset_password_expires_at: null
    });

    return true;
  }

  async changePassword(userId, currentPassword, newPassword) {
    if (!currentPassword || !newPassword) {
      throw new Error('VALIDATION_ERROR: Password saat ini dan password baru wajib diisi.');
    }
    if (String(newPassword).length < 8) {
      throw new Error('VALIDATION_ERROR: Password baru minimal 8 karakter.');
    }

    const user = await userRepository.findById(userId);
    if (!user) throw new Error('NOT_FOUND: User tidak ditemukan.');

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) throw new Error('VALIDATION_ERROR: Password saat ini salah.');

    if (await bcrypt.compare(newPassword, user.password)) {
      throw new Error('VALIDATION_ERROR: Password baru tidak boleh sama dengan password saat ini.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await userRepository.update(user, { password: passwordHash });
    return true;
  }

  async aktivasiAkun(token, password) {
    if (!token) throw new Error('VALIDATION_ERROR: Token aktivasi tidak ditemukan.');
    if (!password || String(password).length < 6) throw new Error('VALIDATION_ERROR: Password minimal 6 karakter.');

    const { AktivasiAkun, User, Anggota, Role } = require('../models');

    const aktivasi = await AktivasiAkun.findOne({
      where: { token_hash: token }
    });

    if (!aktivasi) {
      throw new Error('VALIDATION_ERROR: Token aktivasi tidak valid atau tidak ditemukan.');
    }

    if (aktivasi.status === 'digunakan') {
      throw new Error('VALIDATION_ERROR: Token aktivasi ini sudah pernah digunakan. Silakan login menggunakan NIP/NIK dan password Anda.');
    }

    if (aktivasi.status === 'kadaluarsa' || new Date() > new Date(aktivasi.expires_at)) {
      await aktivasi.update({ status: 'kadaluarsa' });
      throw new Error('VALIDATION_ERROR: Token aktivasi telah kedaluwarsa. Silakan hubungi Bendahara untuk mendapatkan tautan aktivasi baru.');
    }

    const anggota = await Anggota.findByPk(aktivasi.anggota_id);
    if (!anggota) {
      throw new Error('NOT_FOUND: Data anggota tidak ditemukan.');
    }

    const roleAnggota = await Role.findOne({ where: { nama_role: 'ANGGOTA' } });
    const roleId = roleAnggota ? roleAnggota.role_id : 1;

    const passwordHash = await bcrypt.hash(password, 12);

    let user = null;
    if (anggota.user_id) {
      user = await User.findByPk(anggota.user_id);
      if (user) {
        await user.update({
          password: passwordHash,
          is_active: true
        });
      }
    }

    if (!user) {
      user = await User.create({
        role_id: roleId,
        email: null,
        password: passwordHash,
        nama_lengkap: anggota.nama_lengkap,
        no_hp: anggota.no_hp || null,
        is_active: true,
        email_verified_at: null
      });

      await anggota.update({ user_id: user.user_id });
    }

    await aktivasi.update({
      status: 'digunakan',
      used_at: new Date()
    });

    return {
      message: 'Akun berhasil diaktivasi. Silakan login menggunakan NIP/NIK dan password Anda.',
      nip_nik: anggota.nip_nik
    };
  }
}

module.exports = new AuthService();
