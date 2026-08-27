const { PengunduranDiri, Anggota, User, Simpanan, Pinjaman, Notifikasi } = require('../models');
const { sendNotificationEmail } = require('../services/emailService');
const { Op } = require('sequelize');

// Ajukan pengunduran diri (Anggota)
exports.ajukan = async (req, res) => {
  try {
    const { alasan, bank, no_rekening, atas_nama } = req.body;
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });

    if (!anggota || anggota.status_keanggotaan !== 'aktif') {
      return res.status(400).json({ message: 'Anda bukan anggota aktif.' });
    }

    // Check active loans
    const activeLoan = await Pinjaman.findOne({
      where: { anggota_id: anggota.anggota_id, status: { [Op.in]: ['dicairkan', 'disetujui_ketua'] } }
    });
    if (activeLoan) {
      return res.status(400).json({ message: 'Anda masih memiliki pinjaman aktif. Lunasi terlebih dahulu.' });
    }

    // Check existing request
    const existing = await PengunduranDiri.findOne({
      where: { anggota_id: anggota.anggota_id, status: { [Op.in]: ['diajukan', 'ditinjau'] } }
    });
    if (existing) {
      return res.status(400).json({ message: 'Anda sudah memiliki pengajuan pengunduran diri yang belum diproses.' });
    }

    const pengajuan = await PengunduranDiri.create({
      anggota_id: anggota.anggota_id,
      alasan,
      bank,
      no_rekening,
      atas_nama,
      tanda_tangan: req.body.tanda_tangan || null,
      status: 'diajukan'
    });

    // Notify bendahara
    const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
    for (const b of bendaharaUsers) {
      await Notifikasi.create({
        user_id: b.user_id,
        judul: 'Pengajuan Pengunduran Diri',
        pesan: `${anggota.nama_lengkap} mengajukan pengunduran diri.`,
        tipe: 'pengunduran_diri',
        link: `/pengunduran-diri/review/${pengajuan.pengunduran_id}`
      });
    }

    res.status(201).json({ message: 'Pengajuan pengunduran diri berhasil.', pengajuan });
  } catch (error) {
    console.error('Ajukan pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get status pengajuan (Anggota)
exports.getStatus = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    const pengajuan = await PengunduranDiri.findAll({
      where: { anggota_id: anggota.anggota_id },
      order: [['created_at', 'DESC']]
    });
    res.json({ pengajuan });
  } catch (error) {
    console.error('Get status error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get daftar pengajuan (Bendahara)
exports.getDaftar = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status;

    const pengajuan = await PengunduranDiri.findAll({
      where,
      include: [{
        model: Anggota, as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota', 'nip_nik'],
        include: [{ model: User, as: 'user', attributes: ['email'] }]
      }],
      order: [['created_at', 'DESC']]
    });

    res.json({ pengajuan });
  } catch (error) {
    console.error('Get daftar error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Approve pengunduran diri (Bendahara)
exports.approve = async (req, res) => {
  try {
    const { catatan } = req.body;
    const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pengajuan) return res.status(404).json({ message: 'Data tidak ditemukan.' });

    // Calculate total simpanan to return
    const totalSimpanan = await Simpanan.sum('jumlah', {
      where: { anggota_id: pengajuan.anggota.anggota_id, status: 'lunas' }
    }) || 0;

    await pengajuan.update({
      status: 'disetujui',
      catatan_bendahara: catatan,
      total_simpanan_dikembalikan: totalSimpanan,
      processed_by: req.user.id,
      processed_at: new Date()
    });

    // Update anggota status
    await pengajuan.anggota.update({ status_keanggotaan: 'mengundurkan_diri' });

    // Deactivate user account
    if (pengajuan.anggota.user) {
      await pengajuan.anggota.user.update({ is_active: false });
    }

    // Notify anggota
    await Notifikasi.create({
      user_id: pengajuan.anggota.user_id,
      judul: 'Pengunduran Diri Disetujui',
      pesan: `Pengunduran diri Anda telah disetujui. Total simpanan dikembalikan: Rp ${totalSimpanan.toLocaleString('id-ID')}`,
      tipe: 'pengunduran_diri'
    });

    if (pengajuan.anggota.user) {
      await sendNotificationEmail(
        pengajuan.anggota.user.email,
        'Pengunduran Diri Disetujui',
        `<p>Pengunduran diri Anda dari koperasi telah disetujui.</p>
         <p><strong>Total Simpanan Dikembalikan:</strong> Rp ${totalSimpanan.toLocaleString('id-ID')}</p>`
      );
    }

    res.json({ message: 'Pengunduran diri disetujui.', totalSimpanan });
  } catch (error) {
    console.error('Approve pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Upload Bukti Transfer Pengembalian Dana (Bendahara)
exports.uploadBuktiTransfer = async (req, res) => {
  try {
    const pengajuan = await PengunduranDiri.findByPk(req.params.id);
    if (!pengajuan) return res.status(404).json({ message: 'Data tidak ditemukan.' });

    if (!req.file) {
      return res.status(400).json({ message: 'File bukti transfer tidak ditemukan.' });
    }

    await pengajuan.update({
      bukti_transfer: req.file.filename,
      status: 'selesai' // Or 'disetujui' depending on their flow, we'll mark as selesai
    });

    res.json({ message: 'Bukti transfer berhasil diunggah.', pengajuan });
  } catch (error) {
    console.error('Upload bukti transfer error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Reject pengunduran diri (Bendahara)
exports.reject = async (req, res) => {
  try {
    const { catatan } = req.body;
    const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pengajuan) return res.status(404).json({ message: 'Data tidak ditemukan.' });

    await pengajuan.update({
      status: 'ditolak',
      catatan_bendahara: catatan,
      processed_by: req.user.id,
      processed_at: new Date()
    });

    await Notifikasi.create({
      user_id: pengajuan.anggota.user_id,
      judul: 'Pengunduran Diri Ditolak',
      pesan: `Pengunduran diri Anda ditolak. Alasan: ${catatan || '-'}`,
      tipe: 'pengunduran_diri'
    });

    res.json({ message: 'Pengunduran diri ditolak.' });
  } catch (error) {
    console.error('Reject pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
