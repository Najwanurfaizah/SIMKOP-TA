const { Angsuran, Pinjaman, Anggota, User, Transaksi } = require('../models');
const { createTransaction } = require('../services/midtransService');
const { Op } = require('sequelize');

// Get jadwal angsuran (Anggota)
exports.getJadwal = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    const { pinjaman_id } = req.query;

    const where = { anggota_id: anggota.anggota_id };
    if (pinjaman_id) where.pinjaman_id = pinjaman_id;

    const angsuran = await Angsuran.findAll({
      where,
      include: [{ model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman', 'jumlah_pinjaman'] }],
      order: [['jatuh_tempo', 'ASC']]
    });

    res.json({ angsuran });
  } catch (error) {
    console.error('Get jadwal error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Bayar angsuran (Anggota)
exports.bayarAngsuran = async (req, res) => {
  try {
    const { nominal } = req.body;
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    const angsuran = await Angsuran.findOne({
      where: { angsuran_id: req.params.id, anggota_id: anggota.anggota_id, status: { [Op.in]: ['belum_bayar', 'terlambat', 'sebagian'] } },
      include: [{ model: Pinjaman, as: 'pinjaman' }]
    });

    if (!angsuran) {
      return res.status(404).json({ message: 'Angsuran tidak ditemukan atau sudah lunas.' });
    }

    const sisaTagihan = parseFloat(angsuran.total_angsuran) - parseFloat(angsuran.jumlah_dibayar || 0);
    const nominalBayar = nominal ? parseFloat(nominal) : sisaTagihan;

    if (nominalBayar <= 0 || nominalBayar > sisaTagihan) {
      return res.status(400).json({ message: `Nominal tidak valid. Sisa tagihan: Rp ${sisaTagihan.toLocaleString('id-ID')}` });
    }

    const orderId = `ANGSUR-${anggota.anggota_id}-${angsuran.angsuran_id}-${Date.now()}`;

    // Create transaksi
    const transaksi = await Transaksi.create({
      user_id: req.user.id,
      tipe: 'angsuran',
      angsuran_id: angsuran.angsuran_id,
      jumlah: nominalBayar,
      midtrans_order_id: orderId,
      status: 'pending'
    });

    const itemDetails = [{
      id: `angsuran-${angsuran.angsuran_id}`,
      price: nominalBayar,
      quantity: 1,
      name: `Angsuran ke-${angsuran.angsuran_ke} - ${angsuran.pinjaman.nomor_pinjaman}`
    }];

    const customerDetails = {
      first_name: anggota.nama_lengkap,
      email: req.user.email
    };

    const midtransResult = await createTransaction(orderId, nominalBayar, itemDetails, customerDetails);

    await transaksi.update({
      snap_token: midtransResult.token,
      redirect_url: midtransResult.redirect_url
    });

    res.json({
      message: 'Transaksi pembayaran angsuran berhasil dibuat.',
      snapToken: midtransResult.token,
      redirectUrl: midtransResult.redirect_url,
      orderId
    });
  } catch (error) {
    console.error('Bayar angsuran error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

// Riwayat angsuran (Anggota)
exports.getRiwayat = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    const angsuran = await Angsuran.findAll({
      where: { anggota_id: anggota.anggota_id, status: 'lunas' },
      include: [{ model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman'] }],
      order: [['tanggal_bayar', 'DESC']]
    });
    res.json({ angsuran });
  } catch (error) {
    console.error('Get riwayat error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Monitoring angsuran (Bendahara)
exports.getMonitoring = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (status) where.status = status;

    const include = [
      { model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman'] },
      {
        model: Anggota, as: 'anggota_angsuran', // Note: mapped as anggota_angsuran in index.js
        attributes: ['nama_lengkap', 'no_anggota']
      }
    ];

    if (search) {
      include[1].where = {
        [Op.or]: [
          { nama_lengkap: { [Op.like]: `%${search}%` } },
          { no_anggota: { [Op.like]: `%${search}%` } }
        ]
      };
    }

    const { count, rows } = await Angsuran.findAndCountAll({
      where,
      include,
      order: [['jatuh_tempo', 'ASC']],
      limit: parseInt(limit),
      offset
    });

    res.json({
      angsuran: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get monitoring error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Update Massal (Bulk Update) Angsuran (Bendahara) - Potong Gaji
exports.bulkUpdateAngsuran = async (req, res) => {
  try {
    const { angsuran_ids } = req.body;
    if (!angsuran_ids || !Array.isArray(angsuran_ids) || angsuran_ids.length === 0) {
      return res.status(400).json({ message: 'Tidak ada data angsuran yang dipilih.' });
    }

    // Since angsuran has total_angsuran, we should update jumlah_dibayar = total_angsuran as well
    const angsurans = await Angsuran.findAll({
      where: { angsuran_id: { [Op.in]: angsuran_ids } }
    });

    for (const angsuran of angsurans) {
      await angsuran.update({
        status: 'lunas',
        jumlah_dibayar: angsuran.total_angsuran,
        tanggal_bayar: new Date()
      });
      
      // Check if all angsurans for this pinjaman are lunas
      const sisaBelumLunas = await Angsuran.count({
        where: {
          pinjaman_id: angsuran.pinjaman_id,
          status: { [Op.ne]: 'lunas' }
        }
      });
      
      if (sisaBelumLunas === 0) {
        await Pinjaman.update(
          { status: 'selesai' },
          { where: { pinjaman_id: angsuran.pinjaman_id } }
        );
      }
    }

    res.json({ message: 'Status angsuran berhasil diperbarui menjadi lunas.' });
  } catch (error) {
    console.error('Bulk update angsuran error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat memperbarui data.' });
  }
};
