const { Simpanan, Anggota, Transaksi, User, SystemSettings } = require('../models');
const { createTransaction } = require('../services/midtransService');
const { Op } = require('sequelize');

// Get simpanan anggota
exports.getSimpanan = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const simpananPokok = await Simpanan.findOne({
      where: { anggota_id: anggota.anggota_id, jenis: 'pokok', status: 'lunas' }
    });

    const simpananWajib = await Simpanan.findAll({
      where: { anggota_id: anggota.anggota_id, jenis: 'wajib' },
      order: [['periode', 'DESC']]
    });

    const totalSimpananWajib = await Simpanan.sum('jumlah', {
      where: { anggota_id: anggota.anggota_id, jenis: 'wajib', status: 'lunas' }
    }) || 0;

    const totalSimpanan = (simpananPokok ? parseFloat(simpananPokok.jumlah) : 0) + totalSimpananWajib;

    res.json({
      simpananPokok,
      simpananWajib,
      totalSimpananWajib,
      totalSimpanan
    });
  } catch (error) {
    console.error('Get simpanan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Bayar simpanan wajib
exports.bayarSimpananWajib = async (req, res) => {
  try {
    const { simpanan_id } = req.body;
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });

    const simpanan = await Simpanan.findOne({
      where: { simpanan_id: simpanan_id, anggota_id: anggota.anggota_id, jenis: 'wajib', status: 'pending' }
    });

    // Validate Simpanan
    if (!simpanan) {
      return res.status(404).json({ message: 'Tagihan simpanan wajib tidak ditemukan atau sudah lunas.' });
    }

    const orderId = `SIMPWJB-${anggota.anggota_id}-${simpanan.simpanan_id}-${Date.now()}`;

    // Create Transaksi attempt
    const transaksi = await Transaksi.create({
      user_id: req.user.id,
      tipe: 'simpanan_wajib',
      simpanan_id: simpanan.simpanan_id,
      jumlah: simpanan.jumlah,
      midtrans_order_id: orderId,
      status: 'pending'
    });

    // Create Midtrans transaction
    const itemDetails = [{
      id: `simpanan-wajib-${simpanan.simpanan_id}`,
      price: parseFloat(simpanan.jumlah),
      quantity: 1,
      name: `Simpanan Wajib ${simpanan.periode}`
    }];

    const customerDetails = {
      first_name: anggota.nama_lengkap,
      email: req.user.email
    };

    const midtransResult = await createTransaction(orderId, parseFloat(simpanan.jumlah), itemDetails, customerDetails);

    await transaksi.update({
      snap_token: midtransResult.token,
      redirect_url: midtransResult.redirect_url
    });

    res.json({
      message: 'Transaksi pembayaran Simpanan Wajib berhasil dibuat.',
      snapToken: midtransResult.token,
      redirectUrl: midtransResult.redirect_url,
      orderId
    });
  } catch (error) {
    console.error('Bayar simpanan wajib error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

// Bayar simpanan wajib bulan ini (create record if not exists, then pay)
exports.bayarSimpananWajibBulanIni = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    // Get nominal from settings
    const setting = await SystemSettings.findOne({ where: { setting_key: 'simpanan_wajib' } });
    const nominal = setting ? parseFloat(setting.setting_value) : 100000;

    // Get current period
    const now = new Date();
    const periode = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // Check if already exists and paid for this period
    let simpanan = await Simpanan.findOne({
      where: {
        anggota_id: anggota.anggota_id,
        jenis: 'wajib',
        periode: periode
      }
    });

    if (simpanan && simpanan.status === 'lunas') {
      return res.status(400).json({ message: `Simpanan Wajib bulan ini (${periode}) sudah lunas.` });
    }

    // Create simpanan if it doesn't exist at all
    if (!simpanan) {
      simpanan = await Simpanan.create({
        anggota_id: anggota.anggota_id,
        jenis: 'wajib',
        jumlah: nominal,
        periode: periode,
        status: 'pending'
      });
    }

    const orderId = `SIMPWJB-${anggota.anggota_id}-${simpanan.simpanan_id}-${Date.now()}`;

    // Create Midtrans transaction
    const itemDetails = [{
      id: `simpanan-wajib-${simpanan.simpanan_id}`,
      price: nominal,
      quantity: 1,
      name: `Simpanan Wajib ${periode}`
    }];

    const customerDetails = {
      first_name: anggota.nama_lengkap,
      email: req.user.email
    };

    const midtransResult = await createTransaction(orderId, nominal, itemDetails, customerDetails);

    // Create Transaksi attempt (1 tagihan -> n transaksi)
    const transaksi = await Transaksi.create({
      user_id: req.user.id,
      tipe: 'simpanan_wajib',
      simpanan_id: simpanan.simpanan_id,
      jumlah: nominal,
      midtrans_order_id: orderId,
      snap_token: midtransResult.token,
      redirect_url: midtransResult.redirect_url,
      status: 'pending'
    });

    res.json({
      message: 'Transaksi pembayaran Simpanan Wajib berhasil dibuat.',
      snapToken: midtransResult.token,
      redirectUrl: midtransResult.redirect_url,
      orderId
    });
  } catch (error) {
    console.error('Bayar simpanan wajib bulan ini error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

// Riwayat simpanan
exports.getRiwayat = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    const simpanan = await Simpanan.findAll({
      where: { anggota_id: anggota.anggota_id, status: 'lunas' },
      order: [['tanggal_pembayaran', 'DESC']]
    });
    res.json({ simpanan });
  } catch (error) {
    console.error('Get riwayat error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Monitoring simpanan (Bendahara)
exports.getMonitoring = async (req, res) => {
  try {
    const { jenis, status, search, page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (jenis) where.jenis = jenis;
    if (status) {
      where.status = status;
    } else {
      where.status = 'lunas';
    }

    const include = [{
      model: Anggota,
      as: 'anggota',
      attributes: ['nama_lengkap', 'no_anggota', 'nip_nik']
    }];

    if (search) {
      include[0].where = {
        [Op.or]: [
          { nama_lengkap: { [Op.like]: `%${search}%` } },
          { no_anggota: { [Op.like]: `%${search}%` } }
        ]
      };
    }

    const { count, rows } = await Simpanan.findAndCountAll({
      where,
      include,
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    const totalSimpananLunas = await Simpanan.sum('jumlah', { where: { status: 'lunas' } }) || 0;

    res.json({
      simpanan: rows,
      totalSimpananLunas,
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

// Update Massal (Bulk Update) Simpanan Wajib (Bendahara) - Potong Gaji
exports.bulkUpdateSimpananWajib = async (req, res) => {
  try {
    const { simpanan_ids } = req.body;
    if (!simpanan_ids || !Array.isArray(simpanan_ids) || simpanan_ids.length === 0) {
      return res.status(400).json({ message: 'Tidak ada data simpanan yang dipilih.' });
    }

    await Simpanan.update(
      { status: 'lunas', tanggal_pembayaran: new Date() },
      { where: { simpanan_id: { [Op.in]: simpanan_ids } } }
    );

    res.json({ message: 'Status simpanan berhasil diperbarui menjadi lunas.' });
  } catch (error) {
    console.error('Bulk update simpanan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat memperbarui data.' });
  }
};
