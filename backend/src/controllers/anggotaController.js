const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { User, Anggota, AktivasiAkun, Simpanan, Pinjaman, Pencairan, Angsuran, Transaksi } = require('../models');
const defaultTokenHelper = require('../helpers/tokenHelper');
const defaultPasswordHelper = require('../helpers/passwordHelper');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class AnggotaController extends BaseController {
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
      'getProfil', 'editProfil', 'getDaftarAnggota', 'getDetailAnggota', 'editAnggota',
      'regenerateAktivasiToken', 'nonaktifkanAnggota', 'getBukuAnggotaSaya', 'getBukuAnggotaById'
    ];
    methods.forEach((m) => {
      this[m] = this[m].bind(this);
    });
  }

  async #fetchBukuAnggotaData(anggotaId) {
    const anggota = await Anggota.findByPk(anggotaId, {
      include: [{
        model: User,
        as: 'user',
        attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'foto_profil', 'is_active', 'last_login']
      }]
    });
    if (!anggota) return null;

    const simpananRows = await Simpanan.findAll({
      where: { anggota_id: anggotaId },
      include: [{
        model: Transaksi,
        as: 'transaksi',
        attributes: ['transaksi_id', 'tipe', 'payment_type', 'midtrans_order_id', 'status', 'paid_at']
      }],
      order: [
        ['tanggal_pembayaran', 'DESC'],
        ['periode', 'DESC'],
        ['created_at', 'DESC']
      ]
    });

    const formattedSimpanan = simpananRows.map(s => {
      const plain = s.toJSON();
      if (!plain.keterangan || String(plain.keterangan).trim() === '') {
        const settledTrx = plain.transaksi?.find(t => t.status === 'settlement');
        if (settledTrx) {
          const channel = settledTrx.payment_type ? ` (${String(settledTrx.payment_type).replace(/_/g, ' ').toUpperCase()})` : '';
          plain.keterangan = `Pembayaran Midtrans${channel}`;
        }
      }
      return plain;
    });

    let totalSimpananPokok = 0;
    let totalSimpananWajib = 0;
    let simpananPendingCount = 0;

    for (const s of formattedSimpanan) {
      const nominal = parseFloat(s.jumlah || 0);
      if (s.status === 'lunas') {
        if (s.jenis === 'pokok') totalSimpananPokok += nominal;
        else if (s.jenis === 'wajib') totalSimpananWajib += nominal;
      } else if (s.status === 'pending' || s.status === 'belum_bayar') {
        simpananPendingCount++;
      }
    }

    const totalSimpananLunas = Math.round((totalSimpananPokok + totalSimpananWajib) * 100) / 100;

    const pinjamanRows = await Pinjaman.findAll({
      where: { anggota_id: anggotaId },
      include: [
        {
          model: Pencairan,
          as: 'pencairan',
          attributes: ['pencairan_id', 'tanggal_pencairan', 'jumlah_pencairan', 'bank_tujuan', 'no_rekening_tujuan', 'status', 'keterangan']
        },
        {
          model: Angsuran,
          as: 'angsuran',
          attributes: ['angsuran_id', 'angsuran_ke', 'jumlah_pokok', 'jumlah_jasa', 'total_angsuran', 'jumlah_dibayar', 'status', 'tanggal_bayar']
        }
      ],
      order: [
        ['tanggal_pengajuan', 'DESC'],
        ['created_at', 'DESC']
      ]
    });

    let totalPinjamanNominal = 0;
    let jumlahPinjamanAktif = 0;
    let jumlahPinjamanSelesai = 0;

    const formattedPinjaman = pinjamanRows.map(p => {
      const plain = p.toJSON();
      const angsuranList = plain.angsuran || [];
      const angsuranLunasCount = angsuranList.filter(a => a.status === 'lunas').length;
      const angsuranTotalCount = angsuranList.length;

      let sisaPokok = 0;
      let sisaTagihan = 0;
      let totalDibayar = 0;

      for (const a of angsuranList) {
        const dibayar = parseFloat(a.jumlah_dibayar || 0);
        totalDibayar += dibayar;
        if (a.status !== 'lunas') {
          sisaPokok += parseFloat(a.jumlah_pokok || 0);
          sisaTagihan += Math.max(0, parseFloat(a.total_angsuran || 0) - dibayar);
        }
      }

      if (plain.status === 'dicairkan') jumlahPinjamanAktif++;
      else if (plain.status === 'selesai') jumlahPinjamanSelesai++;

      if (['dicairkan', 'selesai'].includes(plain.status)) {
        totalPinjamanNominal += parseFloat(plain.jumlah_pinjaman || 0);
      }

      plain.summary = {
        angsuranLunasCount,
        angsuranTotalCount,
        sisaPokok: Math.round(sisaPokok * 100) / 100,
        sisaTagihan: Math.round(sisaTagihan * 100) / 100,
        totalDibayar: Math.round(totalDibayar * 100) / 100
      };
      return plain;
    });

    const angsuranRows = await Angsuran.findAll({
      where: { anggota_id: anggotaId },
      include: [{
        model: Pinjaman,
        as: 'pinjaman',
        attributes: ['pinjaman_id', 'nomor_pinjaman', 'jumlah_pinjaman', 'status']
      }],
      order: [
        ['pinjaman_id', 'DESC'],
        ['angsuran_ke', 'ASC']
      ]
    });

    let sisaPokokPinjamanAktif = 0;
    let sisaTotalTagihanAktif = 0;
    let totalAngsuranDibayar = 0;

    const formattedAngsuran = angsuranRows.map(a => {
      const plain = a.toJSON();
      const dibayar = parseFloat(plain.jumlah_dibayar || 0);
      const sisa = Math.max(0, Math.round((parseFloat(plain.total_angsuran || 0) - dibayar) * 100) / 100);
      totalAngsuranDibayar += dibayar;

      if (plain.pinjaman?.status === 'dicairkan' && plain.status !== 'lunas') {
        sisaPokokPinjamanAktif += parseFloat(plain.jumlah_pokok || 0);
        sisaTotalTagihanAktif += sisa;
      }

      plain.sisa_angsuran = sisa;
      return plain;
    });

    return {
      anggota,
      ringkasan: {
        totalSimpananLunas,
        totalSimpananPokok: Math.round(totalSimpananPokok * 100) / 100,
        totalSimpananWajib: Math.round(totalSimpananWajib * 100) / 100,
        simpananPendingCount,
        totalPinjamanNominal: Math.round(totalPinjamanNominal * 100) / 100,
        sisaPokokPinjaman: Math.round(sisaPokokPinjamanAktif * 100) / 100,
        sisaTotalTagihan: Math.round(sisaTotalTagihanAktif * 100) / 100,
        totalAngsuranDibayar: Math.round(totalAngsuranDibayar * 100) / 100,
        jumlahPinjamanAktif,
        jumlahPinjamanSelesai,
        totalPinjamanDiajukan: pinjamanRows.length
      },
      simpanan: formattedSimpanan,
      pinjaman: formattedPinjaman,
      angsuran: formattedAngsuran
    };
  }

  async getProfil(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const user = await User.findByPk(userId, {
        attributes: ['user_id', 'email', 'role_id', 'nama_lengkap', 'no_hp', 'foto_profil'],
        include: [{ association: 'userRole', attributes: ['nama_role'] }]
      });

      if (!user) {
        return this._sendSuccess(res, { message: 'User tidak ditemukan.' }, 404);
      }

      const anggota = await Anggota.findOne({
        where: { user_id: userId },
        include: [{ model: User, as: 'user', attributes: ['email', 'nama_lengkap', 'no_hp', 'foto_profil'] }]
      });

      if (!anggota && user.role_id === 1) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      return this._sendSuccess(res, {
        anggota: anggota || {
          user: {
            email: user.email,
            nama_lengkap: user.nama_lengkap,
            no_hp: user.no_hp,
            foto_profil: user.foto_profil
          },
          role_id: user.role_id,
          nama_lengkap: user.nama_lengkap || (user.role_id === 2 ? 'Bendahara Koperasi' : (user.role_id === 3 ? 'Ketua Koperasi' : 'Administrator SIMKOP')),
          no_hp: user.no_hp
        }
      });
    } catch (error) {
      console.error('Get profil error:', error);
      return this._sendError(res, error);
    }
  }

  async editProfil(req, res) {
    try {
      const {
        nama_lengkap, tempat_lahir, tanggal_lahir, jenis_kelamin,
        alamat, no_hp, no_telepon, jabatan, unit_kerja, pangkat_golongan,
        password
      } = req.body;

      const userId = this._getCurrentUserId(req);
      const user = await User.findByPk(userId);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });

      if (!anggota && user.role_id === 1) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const userUpdate = {};
      if (nama_lengkap !== undefined) userUpdate.nama_lengkap = nama_lengkap;
      if (no_hp !== undefined || no_telepon !== undefined) userUpdate.no_hp = no_hp || no_telepon;
      if (req.file) userUpdate.foto_profil = req.file.filename;
      if (password && password.trim() !== '') {
        userUpdate.password = await this.#passwordHelper.hash(password, 10);
      }
      if (Object.keys(userUpdate).length > 0) {
        await user.update(userUpdate);
      }

      if (anggota) {
        const updateData = {};
        if (nama_lengkap !== undefined) updateData.nama_lengkap = nama_lengkap;
        if (tempat_lahir !== undefined) updateData.tempat_lahir = tempat_lahir;
        if (tanggal_lahir !== undefined) updateData.tanggal_lahir = tanggal_lahir;
        if (jenis_kelamin !== undefined) updateData.jenis_kelamin = jenis_kelamin;
        if (alamat !== undefined) updateData.alamat = alamat;
        if (no_hp !== undefined || no_telepon !== undefined) updateData.no_hp = no_hp || no_telepon;
        if (jabatan !== undefined) updateData.jabatan = jabatan;
        if (unit_kerja !== undefined) updateData.unit_kerja = unit_kerja;
        if (pangkat_golongan !== undefined) updateData.pangkat_golongan = pangkat_golongan;
        await anggota.update(updateData);
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PROFIL_UPDATE',
        description: `Pengguna memperbarui profil pribadi${password && password.trim() !== '' ? ' (termasuk password)' : ''}`,
        referenceType: 'users',
        referenceId: userId
      });

      return this._sendSuccess(res, { message: 'Profil berhasil diperbarui.' });
    } catch (error) {
      console.error('Edit profil error:', error);
      return this._sendError(res, error);
    }
  }

  async getDaftarAnggota(req, res) {
    try {
      const { search, status, page = 1, limit = 10 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);

      const where = { status_keanggotaan: status || 'aktif' };
      if (search) {
        where[Op.or] = [
          { nama_lengkap: { [Op.like]: `%${search}%` } },
          { nip_nik: { [Op.like]: `%${search}%` } },
          { no_anggota: { [Op.like]: `%${search}%` } }
        ];
      }

      const { count, rows } = await Anggota.findAndCountAll({
        where,
        include: [{ model: User, as: 'user', attributes: ['email', 'is_active', 'role_id'], required: false }],
        order: [['nama_lengkap', 'ASC']],
        limit: parseInt(limit),
        offset
      });

      return this._sendSuccess(res, {
        anggota: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('Get daftar anggota error:', error);
      return this._sendError(res, error);
    }
  }

  async getDetailAnggota(req, res) {
    try {
      const anggota = await Anggota.findByPk(req.params.id, {
        include: [{ model: User, as: 'user', attributes: ['email', 'is_active', 'last_login'] }]
      });

      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const aktivasi = await AktivasiAkun.findOne({
        where: { anggota_id: anggota.anggota_id, status: 'aktif' },
        order: [['created_at', 'DESC']]
      });

      return this._sendSuccess(res, {
        anggota,
        aktivasi,
        is_activated: !!anggota.user_id
      });
    } catch (error) {
      console.error('Get detail anggota error:', error);
      return this._sendError(res, error);
    }
  }

  async editAnggota(req, res) {
    try {
      const anggota = await Anggota.findByPk(req.params.id);
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const { nama_lengkap, tempat_lahir, tanggal_lahir, jenis_kelamin, alamat, no_hp, no_telepon, jabatan, unit_kerja, status_kepegawaian, pangkat_golongan } = req.body;

      await anggota.update({
        nama_lengkap: nama_lengkap || anggota.nama_lengkap,
        tempat_lahir: tempat_lahir || anggota.tempat_lahir,
        tanggal_lahir: tanggal_lahir || anggota.tanggal_lahir,
        jenis_kelamin: jenis_kelamin || anggota.jenis_kelamin,
        alamat: alamat || anggota.alamat,
        no_hp: no_hp || no_telepon || anggota.no_hp,
        jabatan: jabatan || anggota.jabatan,
        unit_kerja: unit_kerja || anggota.unit_kerja,
        pangkat_golongan: pangkat_golongan || anggota.pangkat_golongan,
        status_kepegawaian: status_kepegawaian || anggota.status_kepegawaian
      });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'ANGGOTA_EDIT',
        description: `Bendahara memperbarui data anggota ${anggota.nama_lengkap} (ID #${anggota.anggota_id})`,
        referenceType: 'anggota',
        referenceId: anggota.anggota_id
      });

      return this._sendSuccess(res, { message: 'Data anggota berhasil diperbarui.', anggota });
    } catch (error) {
      console.error('Edit anggota error:', error);
      return this._sendError(res, error);
    }
  }

  async regenerateAktivasiToken(req, res) {
    try {
      const anggota = await Anggota.findByPk(req.params.id);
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

      return this._sendSuccess(res, {
        message: 'Token aktivasi baru berhasil dibuat.',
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
      console.error('Regenerate aktivasi token error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat membuat token aktivasi baru.');
    }
  }

  async nonaktifkanAnggota(req, res) {
    try {
      const anggota = await Anggota.findByPk(req.params.id);
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      if (anggota.user_id) {
        const user = await User.findByPk(anggota.user_id);
        if (user) {
          await user.update({ is_active: false });
        }
      }

      await anggota.update({ status_keanggotaan: 'nonaktif' });

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'ANGGOTA_NONAKTIFKAN',
        description: `Admin menonaktifkan keanggotaan ${anggota.nama_lengkap} (ID #${anggota.anggota_id})`,
        referenceType: 'anggota',
        referenceId: anggota.anggota_id
      });

      return this._sendSuccess(res, { message: 'Akun anggota berhasil dinonaktifkan.' });
    } catch (error) {
      console.error('Nonaktifkan anggota error:', error);
      return this._sendError(res, error);
    }
  }

  async getBukuAnggotaSaya(req, res) {
    try {
      const userRole = req.user.role;
      const userId = this._getCurrentUserId(req);
      let targetAnggotaId = null;

      if (userRole === 'anggota') {
        const anggota = await Anggota.findOne({ where: { user_id: userId } });
        if (!anggota) {
          return this._sendSuccess(res, { message: 'Data profil anggota tidak ditemukan.' }, 404);
        }
        targetAnggotaId = anggota.anggota_id;
      } else if (this._isPengurus(req)) {
        if (req.query.anggota_id) {
          targetAnggotaId = parseInt(req.query.anggota_id, 10);
        } else {
          const anggota = await Anggota.findOne({ where: { user_id: userId } });
          if (anggota) targetAnggotaId = anggota.anggota_id;
          else {
            return this._sendSuccess(res, { message: 'Parameter query anggota_id wajib disertakan untuk pengurus.' }, 400);
          }
        }
      } else {
        return this._sendSuccess(res, { message: 'Akses ditolak.' }, 403);
      }

      const data = await this.#fetchBukuAnggotaData(targetAnggotaId);
      if (!data) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      return this._sendSuccess(res, data);
    } catch (error) {
      console.error('Get buku anggota error:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
    }
  }

  async getBukuAnggotaById(req, res) {
    try {
      const requestedId = parseInt(req.params.id, 10);
      if (isNaN(requestedId)) {
        return this._sendSuccess(res, { message: 'ID anggota tidak valid.' }, 400);
      }

      const userRole = req.user.role;
      const userId = this._getCurrentUserId(req);

      if (userRole === 'anggota') {
        const myAnggota = await Anggota.findOne({ where: { user_id: userId } });
        if (!myAnggota || myAnggota.anggota_id !== requestedId) {
          return this._sendSuccess(res, {
            message: 'Akses ditolak. Anda hanya diperbolehkan mengakses buku anggota milik Anda sendiri.'
          }, 403);
        }
      } else if (!this._isPengurus(req)) {
        return this._sendSuccess(res, { message: 'Akses ditolak.' }, 403);
      }

      const data = await this.#fetchBukuAnggotaData(requestedId);
      if (!data) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      return this._sendSuccess(res, data);
    } catch (error) {
      console.error('Get buku anggota by id error:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
    }
  }
}

const anggotaController = new AnggotaController();
anggotaController.AnggotaController = AnggotaController;

module.exports = anggotaController;
