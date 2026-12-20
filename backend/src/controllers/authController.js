const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { User, Anggota, Role, Pendaftaran, AktivasiAkun, sequelize } = require('../models');
const defaultTokenHelper = require('../helpers/tokenHelper');
const defaultPasswordHelper = require('../helpers/passwordHelper');
const defaultEmailAdapter = require('../adapters/emailAdapter');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class AuthController extends BaseController {
  #tokenHelper;
  #passwordHelper;
  #emailAdapter;
  #activityLogHelper;

  constructor({
    tokenHelper = defaultTokenHelper,
    passwordHelper = defaultPasswordHelper,
    emailAdapter = defaultEmailAdapter,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    super();
    this.#tokenHelper = tokenHelper;
    this.#passwordHelper = passwordHelper;
    this.#emailAdapter = emailAdapter;
    this.#activityLogHelper = activityLogHelper;

    const methods = [
      'register', 'login', 'verifyEmail', 'getMe', 'resendVerification',
      'forgotPassword', 'resetPassword', 'changePassword', 'aktivasiAkun'
    ];
    methods.forEach((m) => {
      this[m] = this[m].bind(this);
    });
  }

  #publicUser(user, anggota = null) {
    const member = anggota || user.anggota || null;
    return {
      user_id: user.user_id,
      id: user.user_id,
      email: user.email,
      nama_lengkap: user.nama_lengkap || member?.nama_lengkap || (
        user.role_id === 2
          ? 'Bendahara Koperasi'
          : (user.role_id === 3
              ? 'Ketua Koperasi'
              : (user.userRole?.nama_role?.toLowerCase() === 'admin' || user.role_id === 4 ? 'Administrator SIMKOP' : null))
      ),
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
  }

  async register(req, res) {
    const transaction = await sequelize.transaction();
    try {
      const {
        email, password, nama_lengkap, nip_nik, tempat_lahir,
        tanggal_lahir, jenis_kelamin, pangkat_golongan, alamat,
        no_hp, no_telepon, unit_kerja, jabatan, status_kepegawaian
      } = req.body;

      const normalizedEmail = String(email || '').trim().toLowerCase();
      const normalizedNipNik = String(nip_nik || '').trim();

      if (!normalizedEmail || !password || !nama_lengkap || !normalizedNipNik || !status_kepegawaian) {
        throw new Error('VALIDATION_ERROR: Email, password, nama lengkap, NIP/NIK, dan status kepegawaian wajib diisi.');
      }

      if (String(password).length < 8) {
        throw new Error('VALIDATION_ERROR: Password minimal 8 karakter.');
      }

      if (!['pns', 'non_pns'].includes(status_kepegawaian)) {
        throw new Error('VALIDATION_ERROR: Status kepegawaian harus pns atau non_pns.');
      }

      const existingEmail = await User.findByEmail(normalizedEmail, transaction);
      const existingNik = await Anggota.findByNipNik(normalizedNipNik, transaction);

      if (existingEmail) throw new Error('CONFLICT: Email sudah terdaftar.');
      if (existingNik) throw new Error('CONFLICT: NIP/NIK sudah terdaftar.');

      const roleAnggota = await Role.findByName('ANGGOTA', transaction);
      if (!roleAnggota) throw new Error('SERVER_ERROR: Role ANGGOTA belum tersedia di database.');

      const passwordHash = await this.#passwordHelper.hash(password, 12);
      const rawVerificationToken = this.#tokenHelper.generateRandomToken();
      const verificationTokenHash = this.#tokenHelper.hashToken(rawVerificationToken);
      const verificationExpires = this.#tokenHelper.generateVerificationExpiresAt();

      const user = await User.create({
        role_id: roleAnggota.role_id,
        email: normalizedEmail,
        password: passwordHash,
        nama_lengkap,
        no_hp: no_hp || no_telepon || null,
        is_active: false,
        email_verified_at: null,
        email_verification_token_hash: verificationTokenHash,
        email_verification_expires_at: verificationExpires
      }, { transaction });

      const anggota = await Anggota.create({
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
      }, { transaction });

      const rawTrackingToken = this.#tokenHelper.generateRandomToken();
      const trackingTokenHash = this.#tokenHelper.hashToken(rawTrackingToken);
      const trackingTokenExpires = this.#tokenHelper.generateVerificationExpiresAt();

      await Pendaftaran.create({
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
      }, { transaction });

      await transaction.commit();

      const emailSent = await this.#emailAdapter.sendVerificationEmail(normalizedEmail, rawVerificationToken);
      this.#emailAdapter.sendTrackingLinkEmail(normalizedEmail, rawTrackingToken, nama_lengkap)
        .catch(e => console.log('Tracking link email failed (ignored):', e.message));

      const token = this.#tokenHelper.generateJWT(user);

      await this.#activityLogHelper.logActivity({
        req,
        userId: user.user_id,
        activityType: 'REGISTER',
        description: `Registrasi calon anggota baru (${anggota.nama_lengkap}, Anggota ID #${anggota.anggota_id})`,
        referenceType: 'anggota',
        referenceId: anggota.anggota_id
      });

      return this._sendSuccess(res, {
        message: emailSent
          ? 'Registrasi berhasil. Silakan verifikasi email Anda terlebih dahulu.'
          : 'Registrasi berhasil, tetapi email verifikasi gagal dikirim. Silakan gunakan fitur kirim ulang verifikasi.',
        email_sent: emailSent,
        user: {
          user_id: user.user_id,
          nip_nik: anggota.nip_nik,
          email: user.email
        },
        token,
        tracking_token: rawTrackingToken
      }, 201);
    } catch (error) {
      if (transaction && !transaction.finished) await transaction.rollback();
      console.error('Register error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat registrasi.');
    }
  }

  async login(req, res) {
    try {
      const { identifier, password } = req.body;
      const normalizedIdentifier = String(identifier || '').trim();

      if (!normalizedIdentifier || !password) {
        throw new Error('VALIDATION_ERROR: NIP/NIK/email dan password wajib diisi.');
      }

      let user = null;
      let anggota = null;

      if (normalizedIdentifier.includes('@')) {
        user = await User.findByEmailWithSecret(normalizedIdentifier.toLowerCase());
        anggota = user?.anggota || null;
      } else {
        anggota = await Anggota.findByNipNikWithSecret(normalizedIdentifier);
        user = anggota?.user || null;
      }

      if (!user) {
        throw new Error('UNAUTHORIZED: NIP/NIK atau password salah.');
      }

      const passwordMatch = await this.#passwordHelper.compare(password, user.password);
      if (!passwordMatch) {
        throw new Error('UNAUTHORIZED: NIP/NIK atau password salah.');
      }

      if (!user.is_active) {
        throw new Error('FORBIDDEN: Akun belum aktif atau telah dinonaktifkan.');
      }

      if (anggota && anggota.status_keanggotaan !== 'aktif') {
        throw new Error('FORBIDDEN: Keanggotaan Anda belum aktif.');
      }

      await user.update({ last_login: new Date() });
      const token = this.#tokenHelper.generateJWT(user);

      await this.#activityLogHelper.logActivity({
        req,
        userId: user.user_id,
        activityType: 'LOGIN',
        description: `Login berhasil (${user.email || identifier})`,
        referenceType: 'users',
        referenceId: user.user_id
      });

      return this._sendSuccess(res, {
        message: 'Login berhasil.',
        token,
        user: this.#publicUser(user, anggota)
      });
    } catch (error) {
      console.error('Login error:', error);
      if (error.message?.startsWith('UNAUTHORIZED:')) {
        await this.#activityLogHelper.logActivity({
          req,
          userId: null,
          activityType: 'LOGIN_FAILED',
          description: 'Percobaan login gagal untuk identifier yang dimasukkan',
          referenceType: 'users',
          referenceId: null
        });
      } else if (error.message?.startsWith('FORBIDDEN:')) {
        await this.#activityLogHelper.logActivity({
          req,
          userId: null,
          activityType: 'LOGIN_BLOCKED',
          description: `Login ditolak: ${error.message.replace('FORBIDDEN: ', '')}`,
          referenceType: 'users',
          referenceId: null
        });
      }
      return this._sendError(res, error, 'Terjadi kesalahan server saat login.');
    }
  }

  async verifyEmail(req, res) {
    try {
      const { token } = req.params;
      if (!token) throw new Error('VALIDATION_ERROR: Token verifikasi tidak ditemukan.');

      const tokenHash = this.#tokenHelper.hashToken(token);
      const user = await User.findByVerificationToken(tokenHash);
      if (!user) throw new Error('VALIDATION_ERROR: Token verifikasi tidak valid atau sudah digunakan.');

      if (!user.email_verification_expires_at || new Date() > user.email_verification_expires_at) {
        await user.update({
          email_verification_token_hash: null,
          email_verification_expires_at: null
        });
        throw new Error('VALIDATION_ERROR: Token verifikasi telah kedaluwarsa.');
      }

      await user.update({
        email_verified_at: new Date(),
        email_verification_token_hash: null,
        email_verification_expires_at: null
      });

      return this._sendSuccess(res, {
        message: 'Email berhasil diverifikasi. Silakan lanjutkan pembayaran Simpanan Pokok.'
      });
    } catch (error) {
      console.error('Verify email error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat verifikasi email.');
    }
  }

  async getMe(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const user = await User.findByIdWithDetails(userId);
      if (!user) {
        return this._sendSuccess(res, { message: 'User tidak ditemukan.' }, 404);
      }
      return this._sendSuccess(res, { user: this.#publicUser(user, user.anggota) });
    } catch (error) {
      console.error('Get me error:', error);
      return this._sendError(res, error);
    }
  }

  async resendVerification(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const user = await User.findByIdWithSecret(userId);
      if (!user) throw new Error('NOT_FOUND: User tidak ditemukan.');
      if (!user.email) throw new Error('VALIDATION_ERROR: Email belum tersedia.');
      if (user.email_verified_at) throw new Error('VALIDATION_ERROR: Email sudah terverifikasi.');

      const rawToken = this.#tokenHelper.generateRandomToken();
      await user.update({
        email_verification_token_hash: this.#tokenHelper.hashToken(rawToken),
        email_verification_expires_at: this.#tokenHelper.generateVerificationExpiresAt()
      });

      const sent = await this.#emailAdapter.sendVerificationEmail(user.email, rawToken);
      if (!sent) throw new Error('SERVER_ERROR: Gagal mengirim email verifikasi.');

      return this._sendSuccess(res, { message: 'Email verifikasi berhasil dikirim ulang.' });
    } catch (error) {
      console.error('Resend verification error:', error);
      return this._sendError(res, error);
    }
  }

  async forgotPassword(req, res) {
    try {
      const normalizedEmail = String(req.body.email || '').trim().toLowerCase();
      if (normalizedEmail) {
        const user = await User.findByEmail(normalizedEmail);
        if (user) {
          const rawToken = this.#tokenHelper.generateRandomToken();
          await user.update({
            reset_password_token_hash: this.#tokenHelper.hashToken(rawToken),
            reset_password_expires_at: this.#tokenHelper.generateResetExpiresAt()
          });
          await this.#emailAdapter.sendResetPasswordEmail(normalizedEmail, rawToken);
        }
      }
      return this._sendSuccess(res, { message: 'Jika email terdaftar, tautan reset password akan dikirim.' });
    } catch (error) {
      console.error('Forgot password error:', error);
      return this._sendSuccess(res, { message: 'Jika email terdaftar, tautan reset password akan dikirim.' });
    }
  }

  async resetPassword(req, res) {
    try {
      const { token } = req.params;
      const { password } = req.body;
      if (!token || !password) throw new Error('VALIDATION_ERROR: Token dan password baru wajib diisi.');
      if (String(password).length < 8) throw new Error('VALIDATION_ERROR: Password minimal 8 karakter.');

      const tokenHash = this.#tokenHelper.hashToken(token);
      const user = await User.findByResetToken(tokenHash);
      if (!user) throw new Error('VALIDATION_ERROR: Token reset password tidak valid atau sudah digunakan.');
      if (!user.reset_password_expires_at || new Date() > user.reset_password_expires_at) {
        throw new Error('VALIDATION_ERROR: Token reset password telah kedaluwarsa.');
      }

      const passwordHash = await this.#passwordHelper.hash(password, 12);
      await user.update({
        password: passwordHash,
        reset_password_token_hash: null,
        reset_password_expires_at: null
      });

      await this.#activityLogHelper.logActivity({
        req,
        userId: null,
        activityType: 'RESET_PASSWORD',
        description: 'Pengguna berhasil mereset password melalui tautan reset',
        referenceType: 'users',
        referenceId: null
      });

      return this._sendSuccess(res, { message: 'Password berhasil diubah. Silakan login kembali.' });
    } catch (error) {
      console.error('Reset password error:', error);
      return this._sendError(res, error);
    }
  }

  async changePassword(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) {
        throw new Error('VALIDATION_ERROR: Password saat ini dan password baru wajib diisi.');
      }
      if (String(newPassword).length < 8) {
        throw new Error('VALIDATION_ERROR: Password baru minimal 8 karakter.');
      }

      const user = await User.findByIdWithSecret(userId);
      if (!user) throw new Error('NOT_FOUND: User tidak ditemukan.');

      const match = await this.#passwordHelper.compare(currentPassword, user.password);
      if (!match) throw new Error('VALIDATION_ERROR: Password saat ini salah.');

      if (await this.#passwordHelper.compare(newPassword, user.password)) {
        throw new Error('VALIDATION_ERROR: Password baru tidak boleh sama dengan password saat ini.');
      }

      const passwordHash = await this.#passwordHelper.hash(newPassword, 12);
      await user.update({ password: passwordHash });

      await this.#activityLogHelper.logActivity({
        req,
        userId,
        activityType: 'CHANGE_PASSWORD',
        description: 'Pengguna mengubah password akun sendiri',
        referenceType: 'users',
        referenceId: userId
      });

      return this._sendSuccess(res, { message: 'Password berhasil diubah.' });
    } catch (error) {
      console.error('Change password error:', error);
      return this._sendError(res, error);
    }
  }

  async aktivasiAkun(req, res) {
    try {
      const { token } = req.params;
      const { password } = req.body;
      if (!token) throw new Error('VALIDATION_ERROR: Token aktivasi tidak ditemukan.');
      if (!password || String(password).length < 8) throw new Error('VALIDATION_ERROR: Password minimal 8 karakter.');

      const tokenHash = this.#tokenHelper.hashToken(token);
      const aktivasi = await AktivasiAkun.findOne({
        where: {
          [Op.or]: [
            { token_hash: tokenHash },
            { token_hash: token } // Fallback kompatibilitas token lama sebelum migrasi hashing
          ]
        }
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

      const roleAnggota = await Role.findByName('ANGGOTA');
      const roleId = roleAnggota ? roleAnggota.role_id : 1;
      const passwordHash = await this.#passwordHelper.hash(password, 12);

      let user = null;
      if (anggota.user_id) {
        user = await User.findByPk(anggota.user_id);
        if (user) {
          await user.update({ password: passwordHash, is_active: true });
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

      await aktivasi.update({ status: 'digunakan', used_at: new Date() });

      await this.#activityLogHelper.logActivity({
        req,
        userId: null,
        activityType: 'AKTIVASI_AKUN',
        description: 'Anggota berhasil mengaktivasi akun melalui token aktivasi',
        referenceType: 'users',
        referenceId: null
      });

      return this._sendSuccess(res, {
        message: 'Akun berhasil diaktivasi. Silakan login menggunakan NIP/NIK dan password Anda.',
        nip_nik: anggota.nip_nik
      });
    } catch (error) {
      console.error('Aktivasi akun error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat aktivasi akun.');
    }
  }
}

const authController = new AuthController();
authController.AuthController = AuthController;

module.exports = authController;
