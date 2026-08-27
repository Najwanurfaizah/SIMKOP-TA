const { Anggota, User, Pendaftaran, Simpanan, Notifikasi, SystemSettings, Transaksi, Dokumen } = require('../models');
const { createTransaction } = require('../services/midtransService');
const { sendNotificationEmail } = require('../services/emailService');
const pendaftaranService = require('../services/pendaftaranService');
const { Op } = require('sequelize');

// Get pendaftaran status (Calon Anggota)
exports.getStatus = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({
      where: { user_id: req.user.id },
      include: [{
        model: Pendaftaran,
        as: 'pendaftaran'
      }]
    });

    if (!anggota) {
      return res.status(404).json({ message: 'Data tidak ditemukan.' });
    }

    const setting = await SystemSettings.findOne({ where: { setting_key: 'simpanan_pokok' } });
    const nominal_simpanan_pokok = setting ? parseFloat(setting.setting_value) : 500000;

    res.json({ pendaftaran: anggota.pendaftaran, anggota, nominal_simpanan_pokok });
  } catch (error) {
    console.error('Get status error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Submit form pendaftaran (Calon Anggota)
exports.submitForm = async (req, res) => {
  try {
    const { nama_lengkap, nip_nik, tempat_lahir, tanggal_lahir, alamat, no_hp, pangkat_golongan, unit_kerja, status_kepegawaian } = req.body;

    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    // Update anggota data
    await anggota.update({
      nama_lengkap,
      nip_nik,
      tempat_lahir,
      tanggal_lahir,
      alamat,
      no_hp,
      pangkat_golongan,
      unit_kerja,
      status_kepegawaian
    });

    // Update pendaftaran status
    const pendaftaran = await Pendaftaran.findOne({ where: { anggota_id: anggota.anggota_id } });
    if (pendaftaran && pendaftaran.status_pendaftaran === 'perlu_perbaikan') {
      await pendaftaran.update({ status_pendaftaran: 'menunggu_pembayaran' }); // Move back to pending payment or verif depending on flow
    }

    res.json({ message: 'Data pendaftaran berhasil disimpan.', anggota });
  } catch (error) {
    console.error('Submit form error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Upload dokumen (Calon Anggota)
exports.uploadDokumen = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const pendaftaran = await Pendaftaran.findOne({ where: { anggota_id: anggota.anggota_id } });
    if (!pendaftaran) {
      return res.status(404).json({ message: 'Data pendaftaran tidak ditemukan.' });
    }

    const updateData = {};
    if (req.files) {
      if (req.files.dokumen_ktp) updateData.dokumen_ktp = req.files.dokumen_ktp[0].filename;
      if (req.files.dokumen_sk_kerja) updateData.dokumen_sk_kerja = req.files.dokumen_sk_kerja[0].filename;
      if (req.files.dokumen_pendukung) updateData.dokumen_pendukung = req.files.dokumen_pendukung[0].filename;
    }

    let dokumen = await Dokumen.findOne({ where: { pendaftaran_id: pendaftaran.pendaftaran_id } });
    if (!dokumen) dokumen = await Dokumen.create({ pendaftaran_id: pendaftaran.pendaftaran_id });
    
    const docUpdate = {};
    if (updateData.dokumen_ktp) docUpdate.foto_ktp = updateData.dokumen_ktp;
    if (updateData.dokumen_sk_kerja) docUpdate.pas_foto = updateData.dokumen_sk_kerja; 
    if (updateData.dokumen_pendukung) docUpdate.tanda_tangan = updateData.dokumen_pendukung;
    
    await dokumen.update(docUpdate);

    // After uploading documents, normally wait for payment or verification
    if (pendaftaran.status_pendaftaran === 'perlu_perbaikan') {
      await pendaftaran.update({ status_pendaftaran: 'menunggu_verifikasi' });
    }

    res.json({ message: 'Dokumen berhasil diunggah.', pendaftaran });
  } catch (error) {
    console.error('Upload dokumen error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Bayar Simpanan Pokok (Calon Anggota)
exports.bayarSimpananPokok = async (req, res) => {
  try {
    const result = await pendaftaranService.bayarSimpananPokok(req.user.id, req.user.email);
    res.json({
      message: 'Transaksi pembayaran Simpanan Pokok berhasil dibuat.',
      snapToken: result.snapToken,
      redirectUrl: result.redirectUrl,
      orderId: result.orderId
    });
  } catch (error) {
    console.error('Bayar simpanan pokok error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('BAD_REQUEST:')) {
      return res.status(400).json({ message: error.message.replace('BAD_REQUEST: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

// Get daftar calon anggota (Bendahara)
exports.getCalonAnggota = async (req, res) => {
  try {
    const { status, search } = req.query;
    
    const where = {};
    if (status) {
      where.status_pendaftaran = status;
    } else {
      where.status_pendaftaran = { [Op.notIn]: ['disetujui'] };
    }

    const include = [{
      model: Anggota,
      as: 'anggota',
      where: { status_keanggotaan: 'menunggu_pembayaran' }, // Calon status is menunggu_pembayaran or menunggu_verifikasi
      include: [{ model: User, as: 'user', attributes: ['email'] }]
    }];

    if (search) {
      include[0].where = {
        [Op.or]: [
          { nama_lengkap: { [Op.like]: `%${search}%` } },
          { nip_nik: { [Op.like]: `%${search}%` } }
        ]
      };
    }

    const pendaftaran = await Pendaftaran.findAll({
      where,
      include,
      order: [['created_at', 'DESC']]
    });

    res.json({ pendaftaran });
  } catch (error) {
    console.error('Get calon anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get detail calon anggota (Bendahara)
exports.getDetailCalonAnggota = async (req, res) => {
  try {
    const pendaftaran = await Pendaftaran.findByPk(req.params.id, {
      include: [{
        model: Anggota,
        as: 'anggota',
        include: [
          { model: User, as: 'user', attributes: ['email'] },
          { model: Simpanan, as: 'simpanan', where: { jenis: 'pokok' }, required: false }
        ]
      }]
    });

    if (!pendaftaran) {
      return res.status(404).json({ message: 'Data pendaftaran tidak ditemukan.' });
    }

    res.json({ pendaftaran });
  } catch (error) {
    console.error('Get detail error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Minta perbaikan (Bendahara)
exports.mintaPerbaikan = async (req, res) => {
  try {
    const { catatan } = req.body;
    const pendaftaran = await Pendaftaran.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pendaftaran) {
      return res.status(404).json({ message: 'Data pendaftaran tidak ditemukan.' });
    }

    await pendaftaran.update({
      status_pendaftaran: 'perlu_perbaikan',
      catatan_verifikasi: catatan
    });

    // Create notification
    await Notifikasi.create({
      user_id: pendaftaran.anggota.user.user_id,
      judul: 'Perbaikan Data Diperlukan',
      pesan: `Bendahara meminta perbaikan data pendaftaran Anda. Catatan: ${catatan}`,
      tipe: 'pendaftaran',
      link: '/pendaftaran/status'
    });

    // Send email notification
    await sendNotificationEmail(
      pendaftaran.anggota.user.email,
      'Perbaikan Data Pendaftaran',
      `<p>Data pendaftaran Anda memerlukan perbaikan.</p><p><strong>Catatan:</strong> ${catatan}</p>`
    );

    res.json({ message: 'Permintaan perbaikan berhasil dikirim.' });
  } catch (error) {
    console.error('Minta perbaikan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Approve pendaftaran (Bendahara)
exports.approve = async (req, res) => {
  try {
    const noAnggota = await pendaftaranService.approve(req.params.id, req.user.id);
    res.json({ message: 'Pendaftaran berhasil disetujui.', noAnggota });
  } catch (error) {
    console.error('Approve error:', error);
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('BAD_REQUEST:')) {
      return res.status(400).json({ message: error.message.replace('BAD_REQUEST: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
