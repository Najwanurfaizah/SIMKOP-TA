const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { Simpanan, Anggota, Transaksi, Notifikasi } = require('../models');
const defaultActivityLogHelper = require('../helpers/activityLogHelper');

class SimpananController extends BaseController {
  #activityLogHelper;

  constructor({ activityLogHelper = defaultActivityLogHelper } = {}) {
    super();
    this.#activityLogHelper = activityLogHelper;
    this.getSimpanan = this.getSimpanan.bind(this);
    this.getMonitoring = this.getMonitoring.bind(this);
    this.bulkUpdateSimpananWajib = this.bulkUpdateSimpananWajib.bind(this);
    this.bayarSimpananWajib = this.bayarSimpananWajib.bind(this);
    this.bayarSimpananWajibBulanIni = this.bayarSimpananWajibBulanIni.bind(this);
    this.getRiwayat = this.getRiwayat.bind(this);
  }

  #enrichKeterangan(record) {
    const plain = record.toJSON();
    if (!plain.keterangan || String(plain.keterangan).trim() === '') {
      const settledTrx = plain.transaksi?.find(t => t.status === 'settlement');
      if (settledTrx) {
        const channel = settledTrx.payment_type
          ? ` (${String(settledTrx.payment_type).replace(/_/g, ' ').toUpperCase()})`
          : '';
        plain.keterangan = `Pembayaran Midtrans${channel}`;
      }
    }
    return plain;
  }

  async getSimpanan(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const simpananPokokRaw = await Simpanan.findOne({
        where: { anggota_id: anggota.anggota_id, jenis: 'pokok', status: 'lunas' },
        include: [{
          model: Transaksi,
          as: 'transaksi',
          attributes: ['transaksi_id', 'tipe', 'payment_type', 'midtrans_order_id', 'status', 'paid_at']
        }]
      });

      const simpananPokok = simpananPokokRaw ? this.#enrichKeterangan(simpananPokokRaw) : null;

      const simpananWajibRaw = await Simpanan.findAll({
        where: { anggota_id: anggota.anggota_id, jenis: 'wajib' },
        include: [{
          model: Transaksi,
          as: 'transaksi',
          attributes: ['transaksi_id', 'tipe', 'payment_type', 'midtrans_order_id', 'status', 'paid_at']
        }],
        order: [
          ['periode', 'DESC'],
          ['created_at', 'DESC']
        ]
      });

      const simpananWajib = simpananWajibRaw.map(s => this.#enrichKeterangan(s));
      const totalSimpananPokok = simpananPokok ? parseFloat(simpananPokok.jumlah) : 0;

      const totalSimpananWajib = await Simpanan.sum('jumlah', {
        where: { anggota_id: anggota.anggota_id, jenis: 'wajib', status: 'lunas' }
      }) || 0;

      const totalSimpanan = totalSimpananPokok + totalSimpananWajib;
      const kewajibanPendingCount = simpananWajib.filter(s => s.status === 'pending' || s.status === 'belum_bayar').length;

      return this._sendSuccess(res, {
        simpananPokok,
        simpananWajib,
        totalSimpananPokok,
        totalSimpananWajib,
        totalSimpanan,
        kewajibanPendingCount
      });
    } catch (error) {
      console.error('Get simpanan error:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
    }
  }

  async getMonitoring(req, res) {
    try {
      const { jenis, status, periode, search, page = 1, limit = 10 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);

      const where = {};
      if (jenis && jenis !== 'all') where.jenis = jenis;

      if (status && status !== 'all') {
        if (status === 'pending' || status === 'belum_lunas') {
          where.status = { [Op.in]: ['pending', 'belum_bayar'] };
        } else {
          where.status = status;
        }
      }

      if (periode && periode.trim() !== '') {
        where.periode = periode.trim();
      }

      const include = [
        {
          model: Anggota,
          as: 'anggota',
          attributes: ['anggota_id', 'nama_lengkap', 'no_anggota', 'nip_nik', 'unit_kerja', 'status_keanggotaan']
        },
        {
          model: Transaksi,
          as: 'transaksi',
          attributes: ['transaksi_id', 'tipe', 'payment_type', 'midtrans_order_id', 'status', 'paid_at']
        }
      ];

      if (search && search.trim() !== '') {
        include[0].where = {
          [Op.or]: [
            { nama_lengkap: { [Op.like]: `%${search.trim()}%` } },
            { no_anggota: { [Op.like]: `%${search.trim()}%` } },
            { nip_nik: { [Op.like]: `%${search.trim()}%` } }
          ]
        };
      }

      const { count, rows } = await Simpanan.findAndCountAll({
        where,
        include,
        distinct: true,
        order: [
          ['created_at', 'DESC'],
          ['simpanan_id', 'DESC']
        ],
        limit: parseInt(limit),
        offset
      });

      const formattedRows = rows.map(r => this.#enrichKeterangan(r));

      const totalSimpananLunas = await Simpanan.sum('jumlah', { where: { status: 'lunas' } }) || 0;
      const totalPokokLunas = await Simpanan.sum('jumlah', { where: { jenis: 'pokok', status: 'lunas' } }) || 0;
      const totalWajibLunas = await Simpanan.sum('jumlah', { where: { jenis: 'wajib', status: 'lunas' } }) || 0;
      const totalWajibPending = await Simpanan.sum('jumlah', {
        where: { jenis: 'wajib', status: { [Op.in]: ['pending', 'belum_bayar'] } }
      }) || 0;
      const countPending = await Simpanan.count({
        where: { jenis: 'wajib', status: { [Op.in]: ['pending', 'belum_bayar'] } }
      });

      return this._sendSuccess(res, {
        simpanan: formattedRows,
        totalSimpananLunas,
        summary: {
          totalSimpananLunas,
          totalPokokLunas,
          totalWajibLunas,
          totalWajibPending,
          countPending
        },
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('Get monitoring error:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
    }
  }

  async bulkUpdateSimpananWajib(req, res) {
    try {
      const { simpanan_ids, catatan, tanggal_pencatatan } = req.body;

      if (!simpanan_ids || !Array.isArray(simpanan_ids) || simpanan_ids.length === 0) {
        return this._sendSuccess(res, { message: 'Tidak ada data simpanan yang dipilih.' }, 400);
      }

      const targetSimpanans = await Simpanan.findAll({
        where: {
          simpanan_id: { [Op.in]: simpanan_ids },
          jenis: 'wajib'
        },
        include: [{
          model: Anggota,
          as: 'anggota',
          attributes: ['anggota_id', 'user_id', 'nama_lengkap']
        }]
      });

      const toProcess = targetSimpanans.filter(s => !s.isLunas());
      const skippedCount = simpanan_ids.length - toProcess.length;

      if (toProcess.length === 0) {
        return this._sendSuccess(res, {
          message: 'Semua data simpanan yang dipilih sudah berstatus lunas atau tidak valid untuk diproses.',
          processedCount: 0,
          skippedCount: simpanan_ids.length
        });
      }

      const tglBayar = tanggal_pencatatan ? new Date(tanggal_pencatatan) : new Date();

      for (const simpanan of toProcess) {
        const keteranganAudit = catatan && String(catatan).trim() !== ''
          ? String(catatan).trim()
          : (simpanan.periode ? `Hasil potongan gaji periode ${simpanan.periode}` : 'Hasil potongan gaji (Payroll)');

        await simpanan.markLunas(tglBayar, keteranganAudit);

        if (simpanan.anggota && simpanan.anggota.user_id) {
          const nominalFmt = parseFloat(simpanan.jumlah).toLocaleString('id-ID');
          const periodeInfo = simpanan.periode ? ` Periode ${simpanan.periode}` : '';
          await Notifikasi.create({
            user_id: simpanan.anggota.user_id,
            judul: `Simpanan Wajib${periodeInfo} Dicatat Lunas`,
            pesan: `Hasil pemotongan gaji Simpanan Wajib${periodeInfo} sebesar Rp ${nominalFmt} telah dicatat lunas oleh Bendahara di SIMKOP.`,
            tipe: 'simpanan',
            link: '/simpanan'
          }).catch(e => console.log('Notification error (ignored):', e.message));
        }
      }

      await this.#activityLogHelper.logActivity({
        req,
        activityType: 'SIMPANAN_WAJIB_BULK_LUNAS',
        description: `Bendahara mencatat hasil potongan gaji untuk ${toProcess.length} simpanan wajib`,
        referenceType: 'simpanan',
        referenceId: toProcess[0]?.simpanan_id || null
      });

      return this._sendSuccess(res, {
        message: `Berhasil mencatat hasil potongan gaji untuk ${toProcess.length} simpanan wajib.`,
        processedCount: toProcess.length,
        skippedCount
      });
    } catch (error) {
      console.error('Bulk update simpanan error:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan server saat mencatat hasil potongan gaji.', error: error.message });
    }
  }

  async bayarSimpananWajib(req, res) {
    return this._sendSuccess(res, {
      message: 'Pembayaran Simpanan Wajib mandiri via Midtrans tidak aktif. Pembayaran Simpanan Wajib dicatat oleh Bendahara berdasarkan potongan gaji atau pembayaran yang diterima koperasi.'
    }, 403);
  }

  async bayarSimpananWajibBulanIni(req, res) {
    return this._sendSuccess(res, {
      message: 'Pembayaran Simpanan Wajib mandiri via Midtrans tidak aktif. Pembayaran Simpanan Wajib dicatat oleh Bendahara berdasarkan potongan gaji atau pembayaran yang diterima koperasi.'
    }, 403);
  }

  async getRiwayat(req, res) {
    try {
      const userId = this._getCurrentUserId(req);
      const anggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!anggota) {
        return this._sendSuccess(res, { message: 'Data anggota tidak ditemukan.' }, 404);
      }

      const simpanan = await Simpanan.findAll({
        where: { anggota_id: anggota.anggota_id, status: 'lunas' },
        order: [
          ['tanggal_pembayaran', 'DESC'],
          ['created_at', 'DESC']
        ]
      });

      return this._sendSuccess(res, { simpanan });
    } catch (error) {
      console.error('Get riwayat error:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
    }
  }
}

const simpananController = new SimpananController();
simpananController.SimpananController = SimpananController;

module.exports = simpananController;
