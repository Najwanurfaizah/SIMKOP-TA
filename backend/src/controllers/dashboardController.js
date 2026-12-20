const { Op, literal } = require('sequelize');
const BaseController = require('./BaseController');
const { User, Anggota, Pendaftaran, Simpanan, Pinjaman, Angsuran, PengunduranDiri, Transaksi, Role } = require('../models');

class DashboardController extends BaseController {
  constructor() {
    super();
    this.getDashboard = this.getDashboard.bind(this);
  }

  async #buildAnggotaDashboard(userId) {
    const anggota = await Anggota.findOne({
      where: { user_id: userId },
      include: [{ model: Pendaftaran, as: 'pendaftaran' }]
    });

    if (!anggota || !anggota.isAktif()) {
      return {
        role: 'calon_anggota',
        data: {
          statusPendaftaran: anggota?.pendaftaran?.status_pendaftaran || 'menunggu_pembayaran',
          namaLengkap: anggota?.nama_lengkap || null
        }
      };
    }

    const totalSimpanan = await Simpanan.sum('jumlah', {
      where: { anggota_id: anggota.anggota_id, status: 'lunas' }
    }) || 0;

    const pinjamanAktif = await Pinjaman.findOne({
      where: {
        anggota_id: anggota.anggota_id,
        status: { [Op.in]: ['disetujui_ketua', 'dicairkan'] }
      }
    });

    const angsuranBelumBayar = await Angsuran.count({
      where: {
        anggota_id: anggota.anggota_id,
        status: { [Op.in]: ['belum_bayar', 'terlambat', 'sebagian'] }
      }
    });

    const simpananWajibBelumBayar = await Simpanan.count({
      where: {
        anggota_id: anggota.anggota_id,
        jenis: 'wajib',
        status: 'pending'
      }
    });

    const pendaftaran = await Pendaftaran.findOne({ where: { anggota_id: anggota.anggota_id } });

    const transaksiTerbaru = await Transaksi.findAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
      limit: 5
    });

    return {
      role: 'anggota',
      data: {
        namaLengkap: anggota?.nama_lengkap,
        noAnggota: anggota?.no_anggota,
        totalSimpanan,
        pinjamanAktif: pinjamanAktif ? {
          jumlah: pinjamanAktif.jumlah_pinjaman,
          status: pinjamanAktif.status
        } : null,
        angsuranBelumBayar,
        simpananWajibBelumBayar,
        tanggalBergabung: anggota?.tanggal_bergabung,
        statusPendaftaran: pendaftaran ? pendaftaran.status_pendaftaran : 'disetujui',
        transaksiTerbaru
      }
    };
  }

  async #buildBendaharaDashboard() {
    const totalAnggotaAktif = await Anggota.count({
      where: { status_keanggotaan: 'aktif' },
      include: [{
        model: User,
        as: 'user',
        where: { role_id: 1 },
        required: true
      }]
    });

    const calonAnggotaMenunggu = await Pendaftaran.count({
      where: { status_pendaftaran: 'menunggu_verifikasi' }
    });

    const totalSimpananMasuk = await Simpanan.sum('jumlah', {
      where: { status: 'lunas' }
    }) || 0;

    const pinjamanMenungguReview = await Pinjaman.count({
      where: { status: 'diajukan' }
    });

    const totalPinjamanAktif = await Pinjaman.sum('jumlah_pinjaman', {
      where: { status: { [Op.in]: ['disetujui_ketua', 'dicairkan'] } }
    }) || 0;

    const pengunduranDiriMenunggu = await PengunduranDiri.count({
      where: { status: 'diajukan' }
    });

    return {
      role: 'bendahara',
      data: {
        totalAnggotaAktif,
        calonAnggotaMenunggu,
        totalSimpananMasuk,
        pinjamanMenungguReview,
        totalPinjamanAktif,
        pengunduranDiriMenunggu
      }
    };
  }

  async #buildKetuaDashboard(ketuaUserId) {
    const pinjamanMenungguApproval = await Pinjaman.findAll({
      where: { status: 'ditinjau' },
      include: [{
        model: Anggota,
        as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota', 'nip_nik']
      }],
      order: [['tanggal_pengajuan', 'ASC']]
    });

    const totalDisetujuiBulanIni = await Pinjaman.count({
      where: {
        approved_by: ketuaUserId,
        status: { [Op.in]: ['disetujui_ketua', 'dicairkan', 'selesai'] },
        tanggal_persetujuan: {
          [Op.gte]: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
        }
      }
    });

    const riwayatApproval = await Pinjaman.findAll({
      where: { approved_by: ketuaUserId },
      include: [{
        model: Anggota,
        as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota', 'nip_nik']
      }],
      order: [['tanggal_persetujuan', 'DESC']]
    });

    const totalAnggotaAktif = await Anggota.count({
      where: { status_keanggotaan: 'aktif' },
      include: [{
        model: User,
        as: 'user',
        where: { role_id: 1 },
        required: true
      }]
    });

    const totalSimpananMasuk = await Simpanan.sum('jumlah', {
      where: { status: 'lunas' }
    }) || 0;

    const totalPinjamanAktif = await Pinjaman.sum('jumlah_pinjaman', {
      where: { status: { [Op.in]: ['disetujui_ketua', 'dicairkan'] } }
    }) || 0;

    const pengunduranDiriMenunggu = await PengunduranDiri.count({
      where: { status: 'diajukan' }
    });

    return {
      role: 'ketua',
      data: {
        pinjamanMenungguApproval,
        riwayatApproval,
        totalMenunggu: pinjamanMenungguApproval.length,
        totalDisetujuiBulanIni,
        totalAnggotaAktif,
        totalSimpananMasuk,
        totalPinjamanAktif,
        pengunduranDiriMenunggu
      }
    };
  }

  async #buildAdminDashboard() {
    const roleBendahara = await Role.findByName('BENDAHARA');
    const roleKetua = await Role.findByName('KETUA');
    const roleAdmin = await Role.findByName('ADMIN');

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

    const totalBendahara = roleBendahara ? await User.count({ where: { role_id: roleBendahara.role_id } }) : 0;
    const totalBendaharaAktif = roleBendahara ? await User.count({ where: { role_id: roleBendahara.role_id, is_active: true } }) : 0;

    const totalKetua = roleKetua ? await User.count({ where: { role_id: roleKetua.role_id } }) : 0;
    const totalKetuaAktif = roleKetua ? await User.count({ where: { role_id: roleKetua.role_id, is_active: true } }) : 0;

    const totalAdmin = roleAdmin ? await User.count({ where: { role_id: roleAdmin.role_id } }) : 0;
    const totalSemuaAkun = await User.count();

    const penggunaTerbaru = await User.findAll({
      attributes: ['user_id', 'email', 'nama_lengkap', 'role_id', 'is_active', 'created_at'],
      include: [{ association: 'userRole', attributes: ['nama_role'] }],
      order: [['created_at', 'DESC']],
      limit: 8
    });

    return {
      role: 'admin',
      data: {
        totalSemuaAkun,
        totalAnggota,
        totalAnggotaAktif,
        totalAnggotaNonaktif,
        totalAnggotaBelumAktivasi,
        totalBendahara,
        totalBendaharaAktif,
        totalKetua,
        totalKetuaAktif,
        totalAdmin,
        penggunaTerbaru
      }
    };
  }

  async getDashboard(req, res) {
    try {
      const { role } = req.user;
      const userId = this._getCurrentUserId(req);

      if (role === 'anggota' || role === 'calon_anggota') {
        return this._sendSuccess(res, await this.#buildAnggotaDashboard(userId));
      }
      if (role === 'bendahara') {
        return this._sendSuccess(res, await this.#buildBendaharaDashboard());
      }
      if (role === 'ketua') {
        return this._sendSuccess(res, await this.#buildKetuaDashboard(userId));
      }
      if (role === 'admin') {
        return this._sendSuccess(res, await this.#buildAdminDashboard());
      }

      return this._sendSuccess(res, { role, data: {} });
    } catch (error) {
      console.error('Dashboard error:', error);
      return this._sendError(res, error);
    }
  }
}

const dashboardController = new DashboardController();
dashboardController.DashboardController = DashboardController;

module.exports = dashboardController;
