const { Simpanan, Anggota, Transaksi, User, SystemSettings, Notifikasi } = require('../models');
const { Op } = require('sequelize');
const { logActivity } = require('../services/activityLogService');

/**
 * GET /api/simpanan
 * Get simpanan summary and records for the logged-in member (Anggota)
 */
exports.getSimpanan = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const anggota = await Anggota.findOne({ where: { user_id: userId } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    // 1. Simpanan Pokok (hanya jika lunas)
    const simpananPokokRaw = await Simpanan.findOne({
      where: { anggota_id: anggota.anggota_id, jenis: 'pokok', status: 'lunas' },
      include: [{
        model: Transaksi,
        as: 'transaksi',
        attributes: ['transaksi_id', 'tipe', 'payment_type', 'midtrans_order_id', 'status', 'paid_at']
      }]
    });

    let simpananPokok = null;
    if (simpananPokokRaw) {
      simpananPokok = simpananPokokRaw.toJSON();
      if (!simpananPokok.keterangan || String(simpananPokok.keterangan).trim() === '') {
        const settledTrx = simpananPokok.transaksi?.find(t => t.status === 'settlement');
        if (settledTrx) {
          const channel = settledTrx.payment_type ? ` (${String(settledTrx.payment_type).replace(/_/g, ' ').toUpperCase()})` : '';
          simpananPokok.keterangan = `Pembayaran Midtrans${channel}`;
        }
      }
    }

    // 2. Seluruh riwayat Simpanan Wajib (terurut periode terbaru)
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

    const simpananWajib = simpananWajibRaw.map(s => {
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

    // 3. Hitung akumulasi yang lunas (pending tidak dihitung ke saldo simpanan)
    const totalSimpananPokok = simpananPokok ? parseFloat(simpananPokok.jumlah) : 0;

    const totalSimpananWajib = await Simpanan.sum('jumlah', {
      where: { anggota_id: anggota.anggota_id, jenis: 'wajib', status: 'lunas' }
    }) || 0;

    const totalSimpanan = totalSimpananPokok + totalSimpananWajib;

    // Hitung kewajiban simpanan wajib yang belum dicatat lunas
    const kewajibanPendingCount = simpananWajib.filter(s => s.status === 'pending' || s.status === 'belum_bayar').length;

    res.json({
      simpananPokok,
      simpananWajib,
      totalSimpananPokok,
      totalSimpananWajib,
      totalSimpanan,
      kewajibanPendingCount
    });
  } catch (error) {
    console.error('Get simpanan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

/**
 * GET /api/simpanan/monitoring
 * Monitoring Simpanan (Bendahara)
 * Mendukung filter: status ('all'/'pending'/'lunas'), jenis ('all'/'pokok'/'wajib'), periode (YYYY-MM), search, pagination
 */
exports.getMonitoring = async (req, res) => {
  try {
    const { jenis, status, periode, search, page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {};

    // Filter jenis
    if (jenis && jenis !== 'all') {
      where.jenis = jenis;
    }

    // Filter status: jika 'pending', 'lunas', atau default tampilkan semua
    if (status && status !== 'all') {
      if (status === 'pending' || status === 'belum_lunas') {
        where.status = { [Op.in]: ['pending', 'belum_bayar'] };
      } else {
        where.status = status;
      }
    }

    // Filter periode (YYYY-MM)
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

    // Format rows to ensure keterangan reflects actual transaction evidence
    const formattedRows = rows.map(r => {
      const plain = r.toJSON();
      if (!plain.keterangan || String(plain.keterangan).trim() === '') {
        const settledTrx = plain.transaksi?.find(t => t.status === 'settlement');
        if (settledTrx) {
          const channel = settledTrx.payment_type ? ` (${String(settledTrx.payment_type).replace(/_/g, ' ').toUpperCase()})` : '';
          plain.keterangan = `Pembayaran Midtrans${channel}`;
        }
      }
      return plain;
    });

    // Summary kalkulasi
    const totalSimpananLunas = await Simpanan.sum('jumlah', { where: { status: 'lunas' } }) || 0;
    const totalPokokLunas = await Simpanan.sum('jumlah', { where: { jenis: 'pokok', status: 'lunas' } }) || 0;
    const totalWajibLunas = await Simpanan.sum('jumlah', { where: { jenis: 'wajib', status: 'lunas' } }) || 0;
    const totalWajibPending = await Simpanan.sum('jumlah', {
      where: { jenis: 'wajib', status: { [Op.in]: ['pending', 'belum_bayar'] } }
    }) || 0;
    const countPending = await Simpanan.count({
      where: { jenis: 'wajib', status: { [Op.in]: ['pending', 'belum_bayar'] } }
    });

    res.json({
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
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

/**
 * POST /api/simpanan/bulk-update
 * Catat Hasil Potongan Gaji Simpanan Wajib (Bendahara)
 * Menerima array simpanan_ids, memvalidasi hanya Simpanan Wajib yang belum lunas,
 * mengupdate status menjadi lunas, mencatat keterangan audit, dan mengirim notifikasi ke anggota.
 */
exports.bulkUpdateSimpananWajib = async (req, res) => {
  try {
    const { simpanan_ids, catatan, tanggal_pencatatan } = req.body;

    if (!simpanan_ids || !Array.isArray(simpanan_ids) || simpanan_ids.length === 0) {
      return res.status(400).json({ message: 'Tidak ada data simpanan yang dipilih.' });
    }

    // 1. Ambil hanya Simpanan Wajib yang sesuai dengan ID (Simpanan Pokok TIDAK BOLEH diproses lewat potong gaji)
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

    // 2. Filter hanya yang statusnya belum lunas (mencegah double payment / update berulang)
    const toProcess = targetSimpanans.filter(s => s.status !== 'lunas');
    const skippedCount = simpanan_ids.length - toProcess.length;

    if (toProcess.length === 0) {
      return res.status(200).json({
        message: 'Semua data simpanan yang dipilih sudah berstatus lunas atau tidak valid untuk diproses.',
        processedCount: 0,
        skippedCount: simpanan_ids.length
      });
    }

    const tglBayar = tanggal_pencatatan ? new Date(tanggal_pencatatan) : new Date();

    // 3. Update setiap simpanan dan kirim notifikasi ke anggota
    for (const simpanan of toProcess) {
      const keteranganAudit = catatan && String(catatan).trim() !== ''
        ? String(catatan).trim()
        : (simpanan.periode ? `Hasil potongan gaji periode ${simpanan.periode}` : 'Hasil potongan gaji (Payroll)');

      await simpanan.update({
        status: 'lunas',
        tanggal_pembayaran: tglBayar,
        keterangan: keteranganAudit
      });

      // Kirim notifikasi in-app ke anggota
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

    await logActivity({
      req,
      activityType: 'SIMPANAN_WAJIB_BULK_LUNAS',
      description: `Bendahara mencatat hasil potongan gaji untuk ${toProcess.length} simpanan wajib`,
      referenceType: 'simpanan',
      referenceId: toProcess[0]?.simpanan_id || null
    });

    res.json({
      message: `Berhasil mencatat hasil potongan gaji untuk ${toProcess.length} simpanan wajib.`,
      processedCount: toProcess.length,
      skippedCount
    });
  } catch (error) {
    console.error('Bulk update simpanan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat mencatat hasil potongan gaji.', error: error.message });
  }
};

/**
 * POST /api/simpanan/bayar-wajib
 * (Online payment via Midtrans dinonaktifkan sesuai aturan SIMKOP)
 */
exports.bayarSimpananWajib = async (req, res) => {
  return res.status(403).json({
    message: 'Pembayaran Simpanan Wajib mandiri via Midtrans tidak aktif. Pembayaran Simpanan Wajib dicatat oleh Bendahara berdasarkan potongan gaji atau pembayaran yang diterima koperasi.'
  });
};

/**
 * POST /api/simpanan/bayar-wajib-bulan-ini
 * (Online payment via Midtrans dinonaktifkan sesuai aturan SIMKOP)
 */
exports.bayarSimpananWajibBulanIni = async (req, res) => {
  return res.status(403).json({
    message: 'Pembayaran Simpanan Wajib mandiri via Midtrans tidak aktif. Pembayaran Simpanan Wajib dicatat oleh Bendahara berdasarkan potongan gaji atau pembayaran yang diterima koperasi.'
  });
};

/**
 * GET /api/simpanan/riwayat
 * Riwayat simpanan lunas anggota
 */
exports.getRiwayat = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const anggota = await Anggota.findOne({ where: { user_id: userId } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const simpanan = await Simpanan.findAll({
      where: { anggota_id: anggota.anggota_id, status: 'lunas' },
      order: [
        ['tanggal_pembayaran', 'DESC'],
        ['created_at', 'DESC']
      ]
    });

    res.json({ simpanan });
  } catch (error) {
    console.error('Get riwayat error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};
