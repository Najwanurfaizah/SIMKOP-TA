const { Anggota, Simpanan, Pinjaman, Angsuran, User } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../config/database');

// Laporan Anggota
exports.laporanAnggota = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status_keanggotaan = status;

    const anggota = await Anggota.findAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['email'] }],
      order: [['nama_lengkap', 'ASC']]
    });

    const summary = {
      totalAktif: await Anggota.count({ where: { status_keanggotaan: 'aktif' } }),
      totalMenunggu: await Anggota.count({ where: { status_keanggotaan: 'menunggu_pembayaran' } }) + await Anggota.count({ where: { status_keanggotaan: 'menunggu_verifikasi' } }),
      totalNonAktif: await Anggota.count({ where: { status_keanggotaan: { [Op.in]: ['mengundurkan_diri', 'nonaktif'] } } }),
      total: await Anggota.count()
    };

    res.json({ anggota, summary });
  } catch (error) {
    console.error('Laporan anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Laporan Simpanan
exports.laporanSimpanan = async (req, res) => {
  try {
    const { jenis, periode_dari, periode_sampai } = req.query;
    const where = { status: 'lunas' };
    if (jenis) where.jenis = jenis;

    if (periode_dari && periode_sampai) {
      where.periode = { [Op.between]: [periode_dari, periode_sampai] };
    }

    const simpanan = await Simpanan.findAll({
      where,
      include: [{
        model: Anggota, as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota']
      }],
      order: [['tanggal_pembayaran', 'DESC']]
    });

    const totalPokok = await Simpanan.sum('jumlah', {
      where: { jenis: 'pokok', status: 'lunas' }
    }) || 0;

    const totalWajib = await Simpanan.sum('jumlah', {
      where: { jenis: 'wajib', status: 'lunas' }
    }) || 0;

    res.json({
      simpanan,
      summary: { totalPokok, totalWajib, grandTotal: totalPokok + totalWajib }
    });
  } catch (error) {
    console.error('Laporan simpanan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Laporan Pinjaman
exports.laporanPinjaman = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status;

    const pinjaman = await Pinjaman.findAll({
      where,
      include: [{
        model: Anggota, as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota']
      }],
      order: [['tanggal_pengajuan', 'DESC']]
    });

    const totalPinjamanAktif = await Pinjaman.sum('jumlah_pinjaman', {
      where: { status: { [Op.in]: ['disetujui_ketua', 'dicairkan'] } }
    }) || 0;

    const totalPinjamanSelesai = await Pinjaman.sum('jumlah_pinjaman', {
      where: { status: 'selesai' }
    }) || 0;

    const totalJasa = await Angsuran.sum('jumlah_jasa', {
      where: { status: 'lunas' }
    }) || 0;

    res.json({
      pinjaman,
      summary: { totalPinjamanAktif, totalPinjamanSelesai, totalJasa }
    });
  } catch (error) {
    console.error('Laporan pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Laporan Angsuran
exports.laporanAngsuran = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status;

    const angsuran = await Angsuran.findAll({
      where,
      include: [
        { model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman'] },
        { model: Anggota, as: 'anggota_angsuran', attributes: ['nama_lengkap', 'no_anggota'] }
      ],
      order: [['jatuh_tempo', 'ASC']]
    });

    const totalDiterima = await Angsuran.sum('total_angsuran', {
      where: { status: 'lunas' }
    }) || 0;

    const totalBelumBayar = await Angsuran.sum('total_angsuran', {
      where: { status: { [Op.in]: ['belum_bayar', 'terlambat', 'sebagian'] } }
    }) || 0;

    const totalTerlambat = await Angsuran.count({ where: { status: 'terlambat' } });

    res.json({
      angsuran,
      summary: { totalDiterima, totalBelumBayar, totalTerlambat }
    });
  } catch (error) {
    console.error('Laporan angsuran error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
