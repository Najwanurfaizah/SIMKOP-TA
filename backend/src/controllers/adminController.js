const { Op, literal, fn, col } = require('sequelize');
const BaseController = require('./BaseController');
const { User, Anggota, AktivasiAkun, Role, ActivityLog } = require('../models');
const defaultTokenHelper = require('../helpers/tokenHelper');
const defaultPasswordHelper = require('../helpers/passwordHelper');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class AdminController extends BaseController {
  #tokenHelper;
  #passwordHelper;
  #activityLogHelper;

  constructor({
    tokenHelper = defaultTokenHelper,
    passwordHelper = defaultPasswordHelper,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    super();
    this.#tokenHelper = tokenHelper;
    this.#passwordHelper = passwordHelper;
    this.#activityLogHelper = activityLogHelper;

    const methods = [
      'getStats',
      'getDaftarAnggota', 'getDetailAnggota', 'regenerateAktivasiAnggota', 'toggleStatusAnggota', 'resetPasswordAnggota',
      'getDaftarBendahara', 'createAkunBendahara', 'updateAkunBendahara', 'resetPasswordBendahara', 'toggleStatusBendahara',
      'getDaftarKetua', 'createAkunKetua', 'updateAkunKetua', 'resetPasswordKetua', 'toggleStatusKetua',
      'getActivityLogs'
    ];
    methods.forEach((m) => {
      this[m] = this[m].bind(this);
    });
  }

  async #getRoleId(roleName) {
    const role = await Role.findByName(roleName);
    return role ? role.role_id : null;
  }

  async #listByRole(req, res, { roleName, key, errorMsg }) {
    try {
      const roleId = await this.#getRoleId(roleName);
      if (!roleId) return this._sendSuccess(res, { [key]: [] });

      const list = await User.findAll({
        where: { role_id: roleId },
        attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at', 'last_login'],
        order: [['created_at', 'DESC']]
      });

      return this._sendSuccess(res, { [key]: list });
    } catch (error) {
      console.error(`Admin getDaftar${roleName} error:`, error);
      return this._sendError(res, error, errorMsg);
    }
  }

  async #createByRole(req, res, { roleName, key, label, activityType, errorMsg }) {
    try {
      const { email, password, nama_lengkap, no_hp, no_telepon } = req.body;
      const normalizedEmail = String(email || '').trim().toLowerCase();
      const normalizedNama = String(nama_lengkap || '').trim();

      if (!normalizedEmail || !password || !normalizedNama) {
        return this._sendSuccess(res, { message: 'Email, password, dan nama lengkap wajib diisi.' }, 400);
      }
      if (String(password).length < 6) {
        return this._sendSuccess(res, { message: 'Password minimal 6 karakter.' }, 400);
      }

      const existing = await User.findOne({ where: { email: normalizedEmail } });
      if (existing) {
        return this._sendSuccess(res, { message: 'Email sudah terdaftar di sistem.' }, 400);
      }

      const roleId = await this.#getRoleId(roleName);
      if (!roleId) {
        return this._sendSuccess(res, { message: `Role ${roleName} belum tersedia di database.` }, 500);
      }

      const hashedPassword = await this.#passwordHelper.hash(password, 12);
      const user = await User.create({
        email: normalizedEmail,
        password: hashedPassword,
        nama_lengkap: normalizedNama,
        no_hp: no_hp || no_telepon || null,
        role_id: roleId,
        is_active: true,
        email_verified_at: new Date()
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType,
        description: `Admin membuat akun ${label} baru (${user.nama_lengkap} / ${user.email})`,
        referenceType: 'users',
        referenceId: user.user_id
      });

      return this._sendSuccess(res, {
        message: `Akun ${label} berhasil dibuat.`,
        [key]: {
          user_id: user.user_id,
          email: user.email,
          nama_lengkap: user.nama_lengkap,
          no_hp: user.no_hp,
          is_active: user.is_active,
          created_at: user.created_at
        }
      }, 201);
    } catch (error) {
      console.error(`Admin createAkun${label} error:`, error);
      return this._sendError(res, error, errorMsg);
    }
  }

  async #updateByRole(req, res, { roleName, key, label, activityType, errorMsg }) {
    try {
      const { id } = req.params;
      const { email, nama_lengkap, no_hp, is_active } = req.body;

      const roleId = await this.#getRoleId(roleName);
      const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
      if (!user) {
        return this._sendSuccess(res, { message: `Akun ${label} tidak ditemukan.` }, 404);
      }

      const updateData = {};
      if (email) {
        const normalizedEmail = String(email).trim().toLowerCase();
        const existing = await User.findOne({ where: { email: normalizedEmail, user_id: { [Op.ne]: id } } });
        if (existing) {
          return this._sendSuccess(res, { message: 'Email sudah digunakan oleh akun lain.' }, 400);
        }
        updateData.email = normalizedEmail;
      }
      if (nama_lengkap) updateData.nama_lengkap = String(nama_lengkap).trim();
      if (no_hp !== undefined) updateData.no_hp = no_hp;
      if (is_active !== undefined) updateData.is_active = is_active;

      await user.update(updateData);
      await this.#activityLogHelper.logActivity({
        req,
        activityType,
        description: `Admin memperbarui akun ${label} ID #${user.user_id} (${Object.keys(updateData).join(', ')})`,
        referenceType: 'users',
        referenceId: user.user_id
      });
      return this._sendSuccess(res, { message: `Data akun ${label} berhasil diperbarui.`, [key]: user });
    } catch (error) {
      console.error(`Admin updateAkun${label} error:`, error);
      return this._sendError(res, error, errorMsg);
    }
  }

  async #resetPasswordByRole(req, res, { roleName, label, activityType, errorMsg }) {
    try {
      const { id } = req.params;
      const { password } = req.body;

      if (!password || String(password).length < 6) {
        return this._sendSuccess(res, { message: 'Password minimal 6 karakter.' }, 400);
      }

      const roleId = await this.#getRoleId(roleName);
      const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
      if (!user) {
        return this._sendSuccess(res, { message: `Akun ${label} tidak ditemukan.` }, 404);
      }

      const hashedPassword = await this.#passwordHelper.hash(password, 12);
      await user.update({ password: hashedPassword });
      await this.#activityLogHelper.logActivity({
        req,
        activityType,
        description: `Admin mereset password akun ${label} ${user.nama_lengkap} (ID #${user.user_id})`,
        referenceType: 'users',
        referenceId: user.user_id
      });
      return this._sendSuccess(res, { message: `Password akun ${label} (${user.nama_lengkap}) berhasil diperbarui.` });
    } catch (error) {
      console.error(`Admin resetPassword${label} error:`, error);
      return this._sendError(res, error, errorMsg);
    }
  }

  async #toggleStatusByRole(req, res, { roleName, label, activityType, errorMsg }) {
    try {
      const { id } = req.params;
      const roleId = await this.#getRoleId(roleName);
      const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
      if (!user) {
        return this._sendSuccess(res, { message: `Akun ${label} tidak ditemukan.` }, 404);
      }

      const newStatus = req.body.is_active !== undefined ? !!req.body.is_active : !user.is_active;
      await user.update({ is_active: newStatus });

      await this.#activityLogHelper.logActivity({
        req,
        activityType,
        description: `Admin ${newStatus ? 'mengaktifkan' : 'menonaktifkan'} akun ${label} ${user.nama_lengkap} (ID #${user.user_id})`,
        referenceType: 'users',
        referenceId: user.user_id
      });

      return this._sendSuccess(res, {
        message: `Akun ${label} berhasil ${newStatus ? 'diaktifkan' : 'dinonaktifkan'}.`,
        is_active: newStatus
      });
    } catch (error) {
      console.error(`Admin toggleStatus${label} error:`, error);
      return this._sendError(res, error, errorMsg);
    }
  }

  // 1. Statistik Admin Dashboard
  async getStats(req, res) {
    try {
      const roleBendaharaId = await this.#getRoleId('BENDAHARA');
      const roleKetuaId = await this.#getRoleId('KETUA');
      const roleAdminId = await this.#getRoleId('ADMIN');

      const totalAnggota = await Anggota.count();
      const totalAnggotaAktif = await Anggota.count({ where: { status_keanggotaan: 'aktif' } });
      const totalAnggotaNonaktif = await Anggota.count({ where: { status_keanggotaan: 'nonaktif' } });
      const totalAnggotaBelumAktivasi = await Anggota.count({
        where: {
          [Op.or]: [
            { user_id: null },
            { user_id: { [Op.in]: literal('(SELECT user_id FROM users WHERE is_active = false)') } }
          ],
          status_keanggotaan: { [Op.ne]: 'nonaktif' }
        }
      });

      const totalBendahara = roleBendaharaId ? await User.count({ where: { role_id: roleBendaharaId } }) : 0;
      const totalBendaharaAktif = roleBendaharaId ? await User.count({ where: { role_id: roleBendaharaId, is_active: true } }) : 0;

      const totalKetua = roleKetuaId ? await User.count({ where: { role_id: roleKetuaId } }) : 0;
      const totalKetuaAktif = roleKetuaId ? await User.count({ where: { role_id: roleKetuaId, is_active: true } }) : 0;

      const totalAdmin = roleAdminId ? await User.count({ where: { role_id: roleAdminId } }) : 0;
      const totalSemuaAkun = await User.count();

      const akunTerbaru = await User.findAll({
        attributes: ['user_id', 'email', 'nama_lengkap', 'role_id', 'is_active', 'created_at'],
        include: [{ association: 'userRole', attributes: ['nama_role'] }],
        order: [['created_at', 'DESC']],
        limit: 7
      });

      return this._sendSuccess(res, {
        totalSemuaAkun,
        anggota: {
          total: totalAnggota,
          aktif: totalAnggotaAktif,
          nonaktif: totalAnggotaNonaktif,
          belumAktivasi: totalAnggotaBelumAktivasi
        },
        bendahara: {
          total: totalBendahara,
          aktif: totalBendaharaAktif,
          nonaktif: totalBendahara - totalBendaharaAktif
        },
        ketua: {
          total: totalKetua,
          aktif: totalKetuaAktif,
          nonaktif: totalKetua - totalKetuaAktif
        },
        totalAdmin,
        akunTerbaru
      });
    } catch (error) {
      console.error('Admin getStats error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat memuat statistik admin.');
    }
  }

  // 2. Kelola Akun Anggota
  async getDaftarAnggota(req, res) {
    try {
      const { search, status } = req.query;
      const whereAnggota = {};
      if (search) {
        const q = `%${search.trim()}%`;
        whereAnggota[Op.or] = [
          { nama_lengkap: { [Op.like]: q } },
          { nip_nik: { [Op.like]: q } },
          { no_anggota: { [Op.like]: q } }
        ];
      }

      const listAnggota = await Anggota.findAll({
        where: whereAnggota,
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at']
          },
          {
            model: AktivasiAkun,
            as: 'aktivasi_akun',
            where: { status: 'aktif' },
            required: false,
            limit: 1,
            order: [['created_at', 'DESC']]
          }
        ],
        order: [['created_at', 'DESC']]
      });

      let results = listAnggota.map(a => {
        const hasUser = !!a.user;
        const userActive = a.user ? a.user.is_active : false;
        const isAnggotaAktif = a.isAktif();
        const latestAktivasi = a.aktivasi_akun && a.aktivasi_akun.length > 0 ? a.aktivasi_akun[0] : null;

        let accountStatus = 'belum_aktivasi';
        if (!isAnggotaAktif || (hasUser && !userActive)) {
          accountStatus = 'nonaktif';
        } else if (hasUser && userActive) {
          accountStatus = 'aktif';
        }

        return {
          anggota_id: a.anggota_id,
          id: a.anggota_id,
          user_id: a.user_id,
          no_anggota: a.no_anggota,
          nip_nik: a.nip_nik,
          nama_lengkap: a.nama_lengkap,
          email: a.user?.email || null,
          no_hp: a.no_hp || a.user?.no_hp || null,
          unit_kerja: a.unit_kerja,
          jabatan: a.jabatan,
          pangkat_golongan: a.pangkat_golongan,
          status_keanggotaan: a.status_keanggotaan,
          is_user_active: userActive,
          account_status: accountStatus,
          has_active_aktivasi: Boolean(latestAktivasi),
          aktivasi_expires_at: latestAktivasi ? latestAktivasi.expires_at : null,
          created_at: a.created_at
        };
      });

      if (status && status !== 'all') {
        results = results.filter(r => r.account_status === status);
      }

      return this._sendSuccess(res, { anggota: results });
    } catch (error) {
      console.error('Admin getDaftarAnggota error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat memuat data akun anggota.');
    }
  }

  async getDetailAnggota(req, res) {
    try {
      const { id } = req.params;
      const anggota = await Anggota.findByPk(id, {
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at', 'last_login']
          },
          {
            model: AktivasiAkun,
            as: 'aktivasi_akun',
            attributes: ['aktivasi_id', 'anggota_id', 'expires_at', 'status', 'used_at', 'created_at'],
            order: [['created_at', 'DESC']],
            limit: 3
          }
        ]
      });

      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const latestAktivasi = anggota.aktivasi_akun && anggota.aktivasi_akun.length > 0 ? anggota.aktivasi_akun[0] : null;
      return this._sendSuccess(res, {
        anggota: {
          ...anggota.toJSON(),
          latest_aktivasi: latestAktivasi
        }
      });
    } catch (error) {
      console.error('Admin getDetailAnggota error:', error);
      return this._sendError(res, error);
    }
  }

  async regenerateAktivasiAnggota(req, res) {
    try {
      const { id } = req.params;
      const anggota = await Anggota.findByPk(id);
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      await AktivasiAkun.update(
        { status: 'kadaluarsa' },
        { where: { anggota_id: anggota.anggota_id, status: 'aktif' } }
      );

      const activationToken = this.#tokenHelper.generateRandomToken();
      const activationTokenHash = this.#tokenHelper.hashToken(activationToken);
      const activationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const newAktivasi = await AktivasiAkun.create({
        anggota_id: anggota.anggota_id,
        token_hash: activationTokenHash,
        expires_at: activationExpires,
        status: 'aktif'
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'ADMIN_REGENERATE_AKTIVASI',
        description: `Admin membuat ulang token aktivasi akun untuk anggota ${anggota.nama_lengkap} (ID #${anggota.anggota_id})`,
        referenceType: 'anggota',
        referenceId: anggota.anggota_id
      });

      return this._sendSuccess(res, {
        message: 'Token aktivasi akun berhasil dibuat.',
        token: activationToken,
        expires_at: activationExpires,
        aktivasi: {
          aktivasi_id: newAktivasi.aktivasi_id,
          anggota_id: newAktivasi.anggota_id,
          expires_at: newAktivasi.expires_at,
          status: newAktivasi.status
        }
      });
    } catch (error) {
      console.error('Admin regenerateAktivasiAnggota error:', error);
      return this._sendError(res, error, 'Gagal membuat token aktivasi akun.');
    }
  }

  async toggleStatusAnggota(req, res) {
    try {
      const { id } = req.params;
      const anggota = await Anggota.findByPk(id, { include: [{ model: User, as: 'user' }] });
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const shouldActivate = req.body.is_active !== undefined
        ? !!req.body.is_active
        : !anggota.isAktif();

      if (anggota.user) {
        await anggota.user.update({ is_active: shouldActivate });
      }
      const nextStatus = shouldActivate ? 'aktif' : 'nonaktif';
      await anggota.update({ status_keanggotaan: nextStatus });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'ADMIN_TOGGLE_STATUS_ANGGOTA',
        description: `Admin ${shouldActivate ? 'mengaktifkan kembali' : 'menonaktifkan'} akun anggota ${anggota.nama_lengkap} (ID #${anggota.anggota_id})`,
        referenceType: 'anggota',
        referenceId: anggota.anggota_id
      });

      return this._sendSuccess(res, {
        message: `Akun anggota berhasil ${shouldActivate ? 'diaktifkan kembali' : 'dinonaktifkan'}.`,
        is_active: shouldActivate,
        status_keanggotaan: nextStatus
      });
    } catch (error) {
      console.error('Admin toggleStatusAnggota error:', error);
      return this._sendError(res, error, 'Gagal mengubah status akun anggota.');
    }
  }

  async resetPasswordAnggota(req, res) {
    try {
      const { id } = req.params;
      const { password } = req.body;

      if (!password || String(password).length < 6) {
        return this._sendSuccess(res, { message: 'Password minimal 6 karakter.' }, 400);
      }

      const anggota = await Anggota.findByPk(id, { include: [{ model: User, as: 'user' }] });
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      if (!anggota.user) {
        return this._sendSuccess(res, { message: 'Anggota belum memiliki akun login. Buat tautan aktivasi terlebih dahulu.' }, 400);
      }

      const hashedPassword = await this.#passwordHelper.hash(password, 12);
      await anggota.user.update({ password: hashedPassword });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'ADMIN_RESET_PASSWORD_ANGGOTA',
        description: `Admin mereset password akun anggota ${anggota.nama_lengkap} (ID #${anggota.anggota_id})`,
        referenceType: 'users',
        referenceId: anggota.user.user_id
      });

      return this._sendSuccess(res, { message: `Password akun anggota (${anggota.nama_lengkap}) berhasil diperbarui.` });
    } catch (error) {
      console.error('Admin resetPasswordAnggota error:', error);
      return this._sendError(res, error, 'Gagal mereset password akun anggota.');
    }
  }

  // 3. Kelola Akun Bendahara
  async getDaftarBendahara(req, res) {
    return this.#listByRole(req, res, {
      roleName: 'BENDAHARA',
      key: 'bendahara',
      errorMsg: 'Gagal memuat daftar akun bendahara.'
    });
  }

  async createAkunBendahara(req, res) {
    return this.#createByRole(req, res, {
      roleName: 'BENDAHARA',
      key: 'bendahara',
      label: 'Bendahara',
      activityType: 'ADMIN_CREATE_BENDAHARA',
      errorMsg: 'Gagal membuat akun bendahara.'
    });
  }

  async updateAkunBendahara(req, res) {
    return this.#updateByRole(req, res, {
      roleName: 'BENDAHARA',
      key: 'bendahara',
      label: 'Bendahara',
      activityType: 'ADMIN_UPDATE_BENDAHARA',
      errorMsg: 'Gagal memperbarui akun bendahara.'
    });
  }

  async resetPasswordBendahara(req, res) {
    return this.#resetPasswordByRole(req, res, {
      roleName: 'BENDAHARA',
      label: 'Bendahara',
      activityType: 'ADMIN_RESET_PASSWORD_BENDAHARA',
      errorMsg: 'Gagal mereset password bendahara.'
    });
  }

  async toggleStatusBendahara(req, res) {
    return this.#toggleStatusByRole(req, res, {
      roleName: 'BENDAHARA',
      label: 'Bendahara',
      activityType: 'ADMIN_TOGGLE_STATUS_BENDAHARA',
      errorMsg: 'Gagal mengubah status akun bendahara.'
    });
  }

  // 4. Kelola Akun Ketua
  async getDaftarKetua(req, res) {
    return this.#listByRole(req, res, {
      roleName: 'KETUA',
      key: 'ketua',
      errorMsg: 'Gagal memuat daftar akun ketua.'
    });
  }

  async createAkunKetua(req, res) {
    return this.#createByRole(req, res, {
      roleName: 'KETUA',
      key: 'ketua',
      label: 'Ketua',
      activityType: 'ADMIN_CREATE_KETUA',
      errorMsg: 'Gagal membuat akun ketua.'
    });
  }

  async updateAkunKetua(req, res) {
    return this.#updateByRole(req, res, {
      roleName: 'KETUA',
      key: 'ketua',
      label: 'Ketua',
      activityType: 'ADMIN_UPDATE_KETUA',
      errorMsg: 'Gagal memperbarui akun ketua.'
    });
  }

  async resetPasswordKetua(req, res) {
    return this.#resetPasswordByRole(req, res, {
      roleName: 'KETUA',
      label: 'Ketua',
      activityType: 'ADMIN_RESET_PASSWORD_KETUA',
      errorMsg: 'Gagal mereset password ketua.'
    });
  }

  async toggleStatusKetua(req, res) {
    return this.#toggleStatusByRole(req, res, {
      roleName: 'KETUA',
      label: 'Ketua',
      activityType: 'ADMIN_TOGGLE_STATUS_KETUA',
      errorMsg: 'Gagal mengubah status akun ketua.'
    });
  }

  // 5. Audit Log / Monitoring Aktivitas Sistem
  async getActivityLogs(req, res) {
    try {
      const { page = 1, limit = 25, activity_type, search, date_from, date_to } = req.query;
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
      const offset = (parsedPage - 1) * parsedLimit;

      const where = {};
      if (activity_type && activity_type !== 'all') {
        where.activity_type = activity_type;
      }

      if (search && String(search).trim()) {
        const q = `%${String(search).trim()}%`;
        where[Op.or] = [
          { activity_type: { [Op.like]: q } },
          { description: { [Op.like]: q } },
          { ip_address: { [Op.like]: q } },
          { reference_type: { [Op.like]: q } }
        ];
      }

      if (date_from || date_to) {
        where.created_at = {};
        if (date_from) where.created_at[Op.gte] = new Date(`${date_from}T00:00:00`);
        if (date_to) where.created_at[Op.lte] = new Date(`${date_to}T23:59:59`);
      }

      const { count, rows } = await ActivityLog.findAndCountAll({
        where,
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['user_id', 'email', 'nama_lengkap', 'role_id'],
            include: [{ association: 'userRole', attributes: ['nama_role'] }]
          }
        ],
        order: [['created_at', 'DESC']],
        limit: parsedLimit,
        offset
      });

      const distinctTypes = await ActivityLog.findAll({
        attributes: [[fn('DISTINCT', col('activity_type')), 'activity_type']],
        order: [['activity_type', 'ASC']],
        raw: true
      });

      return this._sendSuccess(res, {
        logs: rows,
        activity_types: distinctTypes.map((t) => t.activity_type).filter(Boolean),
        pagination: {
          total: count,
          page: parsedPage,
          limit: parsedLimit,
          totalPages: Math.ceil(count / parsedLimit) || 1
        }
      });
    } catch (error) {
      console.error('Get activity logs error:', error);
      return this._sendError(res, error, 'Gagal memuat data audit log.');
    }
  }
}

const adminController = new AdminController();
adminController.AdminController = AdminController;

module.exports = adminController;
