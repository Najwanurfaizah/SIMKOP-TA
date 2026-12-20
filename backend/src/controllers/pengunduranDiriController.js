const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { PengunduranDiri, Anggota, User, Simpanan, Pinjaman, Angsuran, Notifikasi, sequelize } = require('../models');
const defaultEmailAdapter = require('../adapters/emailAdapter');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class PengunduranDiriController extends BaseController {
  #emailAdapter;
  #activityLogHelper;

  constructor({
    emailAdapter = defaultEmailAdapter,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    super();
    this.#emailAdapter = emailAdapter;
    this.#activityLogHelper = activityLogHelper;
    this.ajukan = this.ajukan.bind(this);
    this.getStatus = this.getStatus.bind(this);
    this.getDaftar = this.getDaftar.bind(this);
    this.getDetail = this.getDetail.bind(this);
    this.approve = this.approve.bind(this);
    this.uploadBuktiTransfer = this.uploadBuktiTransfer.bind(this);
    this.reject = this.reject.bind(this);
  }

  async #checkKewajibanAnggota(anggotaId) {
    const activeLoans = await Pinjaman.findAll({
      where: {
        anggota_id: anggotaId,
        status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui_ketua', 'dicairkan'] }
      },
      attributes: ['pinjaman_id', 'nomor_pinjaman', 'jumlah_pinjaman', 'status']
    });

    const unpaidAngsurans = await Angsuran.findAll({
      where: {
        anggota_id: anggotaId,
        status: { [Op.in]: ['belum_bayar', 'sebagian', 'terlambat', 'pending'] }
      },
      include: [{ model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman'] }],
      attributes: ['angsuran_id', 'pinjaman_id', 'angsuran_ke', 'total_angsuran', 'jumlah_dibayar', 'status']
    });

    let sisaTagihan = 0;
    unpaidAngsurans.forEach(a => {
      const total = parseFloat(a.total_angsuran || 0);
      const dibayar = parseFloat(a.jumlah_dibayar || 0);
      sisaTagihan += Math.max(0, total - dibayar);
    });
    sisaTagihan = Math.round(sisaTagihan * 100) / 100;

    const hasKewajiban = activeLoans.length > 0 || unpaidAngsurans.length > 0 || sisaTagihan > 0;
    let message = '';
    if (hasKewajiban) {
      const parts = [];
      if (activeLoans.length > 0) parts.push(`${activeLoans.length} pinjaman aktif/dalam proses`);
      if (unpaidAngsurans.length > 0) parts.push(`${unpaidAngsurans.length} tagihan angsuran belum lunas (Sisa: Rp ${sisaTagihan.toLocaleString('id-ID')})`);
      message = `Anggota masih memiliki ${parts.join(' dan ')}. Seluruh kewajiban pinjaman dan angsuran wajib diselesaikan terlebih dahulu.`;
    }

    return {
      hasKewajiban,
      activeLoansCount: activeLoans.length,
      unpaidAngsuransCount: unpaidAngsurans.length,
      sisaTagihan,
      activeLoans,
      unpaidAngsurans,
      message
    };
  }

  async #calculateHakPengembalian(anggotaId) {
    const simpananPokokLunas = await Simpanan.sum('jumlah', {
      where: { anggota_id: anggotaId, jenis: 'pokok', status: 'lunas' }
    }) || 0;

    const simpananWajibLunas = await Simpanan.sum('jumlah', {
      where: { anggota_id: anggotaId, jenis: 'wajib', status: 'lunas' }
    }) || 0;

    const totalPengembalian = Math.round((parseFloat(simpananPokokLunas) + parseFloat(simpananWajibLunas)) * 100) / 100;

    return {
      simpanan_pokok_lunas: parseFloat(simpananPokokLunas),
      simpanan_wajib_lunas: parseFloat(simpananWajibLunas),
      simpanan_pokok: parseFloat(simpananPokokLunas),
      simpanan_wajib: parseFloat(simpananWajibLunas),
      total_pengembalian: totalPengembalian
    };
  }

  #resolveTahap(pengajuan) {
    if (pengajuan.status === 'disetujui') {
      return pengajuan.bukti_transfer ? 'selesai' : 'menunggu_transfer';
    }
    return pengajuan.status;
  }

  async ajukan(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });

      if (!anggota || !anggota.isAktif()) {
        return this._sendSuccess(res, { message: 'Hanya anggota aktif yang dapat mengajukan pengunduran diri.' }, 400);
      }

      const existing = await PengunduranDiri.findOne({
        where: {
          anggota_id: anggota.anggota_id,
          status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui'] }
        }
      });
      if (existing) {
        return this._sendSuccess(res, { message: 'Anda sudah memiliki pengajuan pengunduran diri yang sedang aktif atau diproses.' }, 400);
      }

      const kewajibanCheck = await this.#checkKewajibanAnggota(anggota.anggota_id);
      if (kewajibanCheck.hasKewajiban) {
        return this._sendSuccess(res, {
          message: kewajibanCheck.message,
          kewajiban: kewajibanCheck
        }, 400);
      }

      const { alasan, bank, bank_pengembalian, no_rekening, no_rekening_pengembalian, persetujuan_pemohon } = req.body;
      const bankTarget = (bank_pengembalian || bank || anggota.bank || '').trim();
      const rekeningTarget = (no_rekening_pengembalian || no_rekening || anggota.no_rekening || '').trim();

      if (!alasan || !alasan.trim()) {
        return this._sendSuccess(res, { message: 'Alasan pengunduran diri wajib diisi.' }, 400);
      }
      if (!bankTarget) {
        return this._sendSuccess(res, { message: 'Bank tujuan pengembalian simpanan wajib diisi.' }, 400);
      }
      if (!rekeningTarget) {
        return this._sendSuccess(res, { message: 'Nomor rekening tujuan pengembalian wajib diisi.' }, 400);
      }
      if (!persetujuan_pemohon) {
        return this._sendSuccess(res, { message: 'Persetujuan elektronik pemohon wajib dikonfirmasi.' }, 400);
      }

      const pengajuan = await PengunduranDiri.create({
        anggota_id: anggota.anggota_id,
        alasan: alasan.trim(),
        bank_pengembalian: bankTarget,
        no_rekening_pengembalian: rekeningTarget,
        tanggal_pengajuan: new Date(),
        status: 'diajukan'
      });

      const hakPengembalian = await this.#calculateHakPengembalian(anggota.anggota_id);

      const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
      for (const b of bendaharaUsers) {
        await Notifikasi.create({
          user_id: b.user_id,
          judul: 'Pengajuan Pengunduran Diri',
          pesan: `${anggota.nama_lengkap} (${anggota.no_anggota || 'Anggota'}) mengajukan pengunduran diri.`,
          tipe: 'pengunduran_diri',
          link: '/pengunduran-diri/daftar'
        }).catch(err => console.error('Notifikasi Bendahara error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENGUNDURAN_AJUKAN',
        description: `${anggota.nama_lengkap} mengajukan pengunduran diri`,
        referenceType: 'pengunduran_diri',
        referenceId: pengajuan.pengunduran_diri_id
      });

      return this._sendSuccess(res, {
        message: 'Pengajuan pengunduran diri berhasil dikirim dan menunggu verifikasi Bendahara.',
        pengajuan: {
          ...pengajuan.toJSON(),
          id: pengajuan.pengunduran_diri_id,
          atas_nama: anggota.nama_lengkap
        },
        hak_pengembalian: hakPengembalian
      }, 201);
    } catch (error) {
      console.error('Ajukan pengunduran diri error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat mengajukan pengunduran diri.');
    }
  }

  async getStatus(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!anggota) {
        return this._sendSuccess(res, { pengajuan: [], hak_pengembalian: null, kewajiban: null });
      }

      const pengajuanList = await PengunduranDiri.findAll({
        where: { anggota_id: anggota.anggota_id },
        include: [{ model: User, as: 'processor', attributes: ['user_id', 'nama_lengkap', 'email'] }],
        order: [['created_at', 'DESC']]
      });

      const hakPengembalian = await this.#calculateHakPengembalian(anggota.anggota_id);
      const kewajibanCheck = await this.#checkKewajibanAnggota(anggota.anggota_id);

      const enriched = pengajuanList.map((p) => ({
        ...p.toJSON(),
        id: p.pengunduran_diri_id,
        atas_nama: anggota.nama_lengkap,
        tahap: this.#resolveTahap(p),
        hak_pengembalian: hakPengembalian,
        kewajiban: kewajibanCheck,
        total_simpanan_dikembalikan: hakPengembalian.total_pengembalian
      }));

      return this._sendSuccess(res, {
        pengajuan: enriched,
        hak_pengembalian: hakPengembalian,
        kewajiban: kewajibanCheck
      });
    } catch (error) {
      console.error('Get status pengunduran diri error:', error);
      return this._sendError(res, error);
    }
  }

  async getDaftar(req, res) {
    try {
      const { status, search } = req.query;
      const where = {};
      if (status) where.status = status;

      const includeAnggota = {
        model: Anggota,
        as: 'anggota',
        attributes: [
          'anggota_id', 'user_id', 'nama_lengkap', 'no_anggota', 'nip_nik',
          'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'alamat', 'no_hp',
          'status_kepegawaian', 'unit_kerja', 'jabatan', 'pangkat_golongan',
          'bank', 'no_rekening', 'status_keanggotaan', 'tanggal_bergabung'
        ],
        include: [{ model: User, as: 'user', attributes: ['user_id', 'email', 'is_active'] }]
      };

      if (search && search.trim()) {
        includeAnggota.where = {
          [Op.or]: [
            { nama_lengkap: { [Op.like]: `%${search.trim()}%` } },
            { no_anggota: { [Op.like]: `%${search.trim()}%` } },
            { nip_nik: { [Op.like]: `%${search.trim()}%` } }
          ]
        };
      }

      const pengajuanList = await PengunduranDiri.findAll({
        where,
        include: [
          includeAnggota,
          { model: User, as: 'processor', attributes: ['user_id', 'nama_lengkap', 'email'] }
        ],
        order: [['created_at', 'DESC']]
      });

      const enriched = await Promise.all(
        pengajuanList.map(async (p) => {
          const hak = await this.#calculateHakPengembalian(p.anggota_id);
          const kewajiban = await this.#checkKewajibanAnggota(p.anggota_id);

          return {
            ...p.toJSON(),
            id: p.pengunduran_diri_id,
            atas_nama: p.anggota?.nama_lengkap,
            hak_pengembalian: hak,
            kewajiban_status: {
              hasKewajiban: kewajiban.hasKewajiban,
              activeLoansCount: kewajiban.activeLoansCount,
              unpaidAngsuransCount: kewajiban.unpaidAngsuransCount,
              sisaTagihan: kewajiban.sisaTagihan
            },
            tahap: this.#resolveTahap(p),
            total_simpanan_dikembalikan: hak.total_pengembalian
          };
        })
      );

      return this._sendSuccess(res, { pengajuan: enriched });
    } catch (error) {
      console.error('Get daftar pengunduran diri error:', error);
      return this._sendError(res, error);
    }
  }

  async getDetail(req, res) {
    try {
      const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
        include: [
          {
            model: Anggota,
            as: 'anggota',
            attributes: ['anggota_id', 'user_id', 'nama_lengkap', 'no_anggota', 'nip_nik', 'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'alamat', 'no_hp', 'status_kepegawaian', 'unit_kerja', 'jabatan', 'pangkat_golongan', 'bank', 'no_rekening', 'status_keanggotaan', 'tanggal_bergabung'],
            include: [{ model: User, as: 'user', attributes: ['user_id', 'email', 'is_active'] }]
          },
          { model: User, as: 'processor', attributes: ['user_id', 'nama_lengkap', 'email'] }
        ]
      });

      if (!pengajuan) {
        return this._sendSuccess(res, { message: 'Data pengajuan pengunduran diri tidak ditemukan.' }, 404);
      }

      if (req.user.role === 'anggota' && pengajuan.anggota?.user_id !== req.user.id) {
        return this._sendSuccess(res, { message: 'Akses ditolak.' }, 403);
      }

      const hakPengembalian = await this.#calculateHakPengembalian(pengajuan.anggota_id);
      const kewajibanCheck = await this.#checkKewajibanAnggota(pengajuan.anggota_id);

      return this._sendSuccess(res, {
        pengajuan: {
          ...pengajuan.toJSON(),
          id: pengajuan.pengunduran_diri_id,
          atas_nama: pengajuan.anggota?.nama_lengkap,
          hak_pengembalian: hakPengembalian,
          kewajiban: kewajibanCheck,
          tahap: this.#resolveTahap(pengajuan),
          total_simpanan_dikembalikan: hakPengembalian.total_pengembalian
        }
      });
    } catch (error) {
      console.error('Get detail pengunduran diri error:', error);
      return this._sendError(res, error);
    }
  }

  async approve(req, res) {
    try {
      const { catatan } = req.body;
      const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
        include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
      });

      if (!pengajuan) {
        return this._sendSuccess(res, { message: 'Data pengajuan tidak ditemukan.' }, 404);
      }

      if (!pengajuan.canProcess()) {
        return this._sendSuccess(res, { message: `Pengajuan tidak dapat disetujui karena berstatus '${pengajuan.status}'.` }, 400);
      }

      const kewajibanCheck = await this.#checkKewajibanAnggota(pengajuan.anggota_id);
      if (kewajibanCheck.hasKewajiban) {
        return this._sendSuccess(res, {
          message: `Persetujuan ditolak: ${kewajibanCheck.message}`,
          kewajiban: kewajibanCheck
        }, 400);
      }

      const hakPengembalian = await this.#calculateHakPengembalian(pengajuan.anggota_id);
      const currentUserId = this._getCurrentUserId(req);
      const t = await sequelize.transaction();

      try {
        await pengajuan.approve(
          currentUserId,
          catatan ? catatan.trim() : 'Pengajuan disetujui. Menunggu transfer pengembalian dana simpanan oleh Bendahara.',
          t
        );
        await pengajuan.anggota.update({ status_keanggotaan: 'mengundurkan_diri' }, { transaction: t });
        await t.commit();
      } catch (txErr) {
        await t.rollback();
        console.error('Approve transaction error:', txErr);
        return this._sendError(res, txErr, 'Gagal memproses persetujuan pengunduran diri.');
      }

      const memberUserId = pengajuan.anggota?.user_id;
      if (memberUserId) {
        await Notifikasi.create({
          user_id: memberUserId,
          judul: 'Pengajuan Pengunduran Diri Disetujui',
          pesan: `Pengajuan pengunduran diri Anda telah disetujui oleh Bendahara. Total hak pengembalian simpanan Anda: Rp ${hakPengembalian.total_pengembalian.toLocaleString('id-ID')}. Dana akan ditransfer ke rekening ${pengajuan.bank_pengembalian} (${pengajuan.no_rekening_pengembalian}).`,
          tipe: 'pengunduran_diri',
          link: '/pengunduran-diri'
        }).catch(err => console.error('Notifikasi error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENGUNDURAN_APPROVE',
        description: `Bendahara menyetujui pengunduran diri ID #${pengajuan.pengunduran_diri_id} (${pengajuan.anggota?.nama_lengkap || ''})`,
        referenceType: 'pengunduran_diri',
        referenceId: pengajuan.pengunduran_diri_id
      });

      return this._sendSuccess(res, {
        message: 'Pengajuan pengunduran diri berhasil disetujui. Silakan lakukan transfer pengembalian dana dan unggah bukti transfer.',
        pengajuan,
        hak_pengembalian: hakPengembalian
      });
    } catch (error) {
      console.error('Approve pengunduran diri error:', error);
      return this._sendError(res, error);
    }
  }

  async uploadBuktiTransfer(req, res) {
    try {
      const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
        include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
      });

      if (!pengajuan) {
        return this._sendSuccess(res, { message: 'Data pengajuan tidak ditemukan.' }, 404);
      }

      if (pengajuan.status !== 'disetujui') {
        return this._sendSuccess(res, { message: 'Bukti transfer hanya dapat diunggah untuk pengajuan yang telah disetujui.' }, 400);
      }

      if (!req.file) {
        return this._sendSuccess(res, { message: 'File bukti transfer wajib diunggah (JPG/PNG/PDF).' }, 400);
      }

      const hakPengembalian = await this.#calculateHakPengembalian(pengajuan.anggota_id);
      const now = new Date();
      const t = await sequelize.transaction();

      try {
        await pengajuan.setBuktiTransfer(req.file.filename, t);
        await pengajuan.anggota.update({
          status_keanggotaan: 'nonaktif',
          tanggal_keluar: now
        }, { transaction: t });

        if (pengajuan.anggota?.user_id) {
          await User.update(
            { is_active: false },
            { where: { user_id: pengajuan.anggota.user_id }, transaction: t }
          );
        }

        await t.commit();
      } catch (txErr) {
        await t.rollback();
        console.error('Upload bukti transfer transaction error:', txErr);
        return this._sendError(res, txErr, 'Gagal menyimpan bukti transfer dan menyelesaikan pengunduran diri.');
      }

      const memberEmail = pengajuan.anggota?.user?.email;
      if (memberEmail) {
        this.#emailAdapter.sendNotificationEmail(
          memberEmail,
          'Pengunduran Diri Selesai — Bukti Pengembalian Simpanan',
          `<p>Halo <strong>${pengajuan.anggota.nama_lengkap}</strong>,</p>
         <p>Proses pengunduran diri Anda dari Koperasi Pegawai Negeri FT UNAND telah <strong>selesai diproses</strong>.</p>
         <p>Dana simpanan sebesar <strong>Rp ${hakPengembalian.total_pengembalian.toLocaleString('id-ID')}</strong> telah ditransfer ke rekening <strong>${pengajuan.bank_pengembalian} (${pengajuan.no_rekening_pengembalian})</strong>.</p>
         <p>Terima kasih atas partisipasi dan kontribusi Anda selama menjadi anggota koperasi.</p>`
        ).catch(e => console.log('Email non-blocking error:', e.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENGUNDURAN_UPLOAD_BUKTI',
        description: `Bendahara mengunggah bukti transfer & menyelesaikan pengunduran diri ID #${pengajuan.pengunduran_diri_id}`,
        referenceType: 'pengunduran_diri',
        referenceId: pengajuan.pengunduran_diri_id
      });

      return this._sendSuccess(res, {
        message: 'Bukti transfer berhasil diunggah. Pengunduran diri anggota telah selesai diproses.',
        pengajuan,
        hak_pengembalian: hakPengembalian
      });
    } catch (error) {
      console.error('Upload bukti transfer error:', error);
      return this._sendError(res, error);
    }
  }

  async reject(req, res) {
    try {
      const { catatan } = req.body;
      const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
        include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
      });

      if (!pengajuan) {
        return this._sendSuccess(res, { message: 'Data pengajuan tidak ditemukan.' }, 404);
      }

      if (!pengajuan.canProcess()) {
        return this._sendSuccess(res, { message: `Pengajuan tidak dapat ditolak karena berstatus '${pengajuan.status}'.` }, 400);
      }

      const currentUserId = this._getCurrentUserId(req);
      const t = await sequelize.transaction();

      try {
        await pengajuan.update({
          status: 'ditolak',
          disetujui_oleh: currentUserId,
          tanggal_persetujuan: new Date(),
          catatan: catatan ? catatan.trim() : 'Pengajuan pengunduran diri ditolak oleh Bendahara.'
        }, { transaction: t });

        await pengajuan.anggota.update({ status_keanggotaan: 'aktif' }, { transaction: t });
        await t.commit();
      } catch (txErr) {
        await t.rollback();
        console.error('Reject transaction error:', txErr);
        return this._sendError(res, txErr, 'Gagal memproses penolakan pengunduran diri.');
      }

      const memberUserId = pengajuan.anggota?.user_id;
      if (memberUserId) {
        await Notifikasi.create({
          user_id: memberUserId,
          judul: 'Pengajuan Pengunduran Diri Ditolak',
          pesan: `Pengajuan pengunduran diri Anda ditolak oleh Bendahara. Alasan: ${catatan || 'Tidak memenuhi persyaratan.'}`,
          tipe: 'pengunduran_diri',
          link: '/pengunduran-diri'
        }).catch(err => console.error('Notifikasi error:', err.message));
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'PENGUNDURAN_REJECT',
        description: `Bendahara menolak pengunduran diri ID #${pengajuan.pengunduran_diri_id}. Alasan: ${catatan || '-'}`,
        referenceType: 'pengunduran_diri',
        referenceId: pengajuan.pengunduran_diri_id
      });

      return this._sendSuccess(res, { message: 'Pengajuan pengunduran diri ditolak.', pengajuan });
    } catch (error) {
      console.error('Reject pengunduran diri error:', error);
      return this._sendError(res, error);
    }
  }
}

const pengunduranDiriController = new PengunduranDiriController();
pengunduranDiriController.PengunduranDiriController = PengunduranDiriController;

module.exports = pengunduranDiriController;
