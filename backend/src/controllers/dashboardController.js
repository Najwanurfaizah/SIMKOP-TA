const { User, Anggota, Pendaftaran, Simpanan, Pinjaman, Angsuran, PengunduranDiri, Notifikasi, Transaksi } = require('../models');
const { Op } = require('sequelize');

exports.getDashboard = async (req, res) => {
  try {
    const { role } = req.user;

    // Based on role string
    if (role === 'anggota' || role === 'calon_anggota') {
      const anggota = await Anggota.findOne({
        where: { user_id: req.user.id },
        include: [{ model: Pendaftaran, as: 'pendaftaran' }]
      });

      // Handle cases where member hasn't finished registration or hasn't paid
      if (!anggota || anggota.status_keanggotaan !== 'aktif') {
         return res.json({
          role: 'calon_anggota',
          data: {
            statusPendaftaran: anggota?.pendaftaran?.status_pendaftaran || 'menunggu_pembayaran',
            namaLengkap: anggota?.nama_lengkap || null
          }
        });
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
        where: { user_id: req.user.id },
        order: [['created_at', 'DESC']],
        limit: 5
      });

      return res.json({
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
      });
    }

    if (role === 'bendahara') {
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

      return res.json({
        role,
        data: {
          totalAnggotaAktif,
          calonAnggotaMenunggu,
          totalSimpananMasuk,
          pinjamanMenungguReview,
          totalPinjamanAktif,
          pengunduranDiriMenunggu
        }
      });
    }

    if (role === 'ketua') {
      const ketuaUserId = req.user.user_id || req.user.id;

      const pinjamanMenungguApproval = await Pinjaman.findAll({
        where: { status: 'ditinjau' },
        include: [{ 
          model: Anggota, as: 'anggota',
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
        where: {
          approved_by: ketuaUserId
        },
        include: [{ 
          model: Anggota, as: 'anggota',
          attributes: ['nama_lengkap', 'no_anggota', 'nip_nik'] 
        }],
        order: [['tanggal_persetujuan', 'DESC']]
      });

      return res.json({
        role,
        data: {
          pinjamanMenungguApproval,
          riwayatApproval,
          totalMenunggu: pinjamanMenungguApproval.length,
          totalDisetujuiBulanIni
        }
      });
    }

    res.json({ role, data: {} });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
