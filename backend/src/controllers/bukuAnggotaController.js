const { Anggota, User, Simpanan, Pinjaman, Pencairan, Angsuran, Transaksi } = require('../models');
const { Op } = require('sequelize');

/**
 * Helper to fetch complete Buku Anggota data by anggota_id
 */
async function fetchBukuAnggotaData(anggotaId) {
  // 1. Data Anggota & User
  const anggota = await Anggota.findByPk(anggotaId, {
    include: [{
      model: User,
      as: 'user',
      attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'foto_profil', 'is_active', 'last_login']
    }]
  });

  if (!anggota) {
    return null;
  }

  // 2. Riwayat Simpanan & Transaksi
  const simpananRows = await Simpanan.findAll({
    where: { anggota_id: anggotaId },
    include: [{
      model: Transaksi,
      as: 'transaksi',
      attributes: ['transaksi_id', 'tipe', 'payment_type', 'midtrans_order_id', 'status', 'paid_at']
    }],
    order: [
      ['tanggal_pembayaran', 'DESC'],
      ['periode', 'DESC'],
      ['created_at', 'DESC']
    ]
  });

  const formattedSimpanan = simpananRows.map(s => {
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

  // Kalkulasi Simpanan Lunas
  let totalSimpananPokok = 0;
  let totalSimpananWajib = 0;
  let totalSimpananSukarela = 0;
  let simpananPendingCount = 0;

  for (const s of formattedSimpanan) {
    const nominal = parseFloat(s.jumlah || 0);
    if (s.status === 'lunas') {
      if (s.jenis === 'pokok') {
        totalSimpananPokok += nominal;
      } else if (s.jenis === 'wajib') {
        totalSimpananWajib += nominal;
      } else if (s.jenis === 'sukarela') {
        totalSimpananSukarela += nominal;
      }
    } else if (s.status === 'pending' || s.status === 'belum_bayar') {
      simpananPendingCount++;
    }
  }

  const totalSimpananLunas = Math.round((totalSimpananPokok + totalSimpananWajib + totalSimpananSukarela) * 100) / 100;

  // 3. Riwayat Pinjaman & Pencairan
  const pinjamanRows = await Pinjaman.findAll({
    where: { anggota_id: anggotaId },
    include: [
      {
        model: Pencairan,
        as: 'pencairan',
        attributes: ['pencairan_id', 'tanggal_pencairan', 'jumlah_pencairan', 'bank_tujuan', 'no_rekening_tujuan', 'status', 'keterangan']
      },
      {
        model: Angsuran,
        as: 'angsuran',
        attributes: ['angsuran_id', 'angsuran_ke', 'jumlah_pokok', 'jumlah_jasa', 'total_angsuran', 'jumlah_dibayar', 'status', 'tanggal_bayar']
      }
    ],
    order: [
      ['tanggal_pengajuan', 'DESC'],
      ['created_at', 'DESC']
    ]
  });

  let totalPinjamanNominal = 0;
  let jumlahPinjamanAktif = 0;
  let jumlahPinjamanSelesai = 0;

  const formattedPinjaman = pinjamanRows.map(p => {
    const plain = p.toJSON();
    const angsuranList = plain.angsuran || [];
    const angsuranLunasCount = angsuranList.filter(a => a.status === 'lunas').length;
    const angsuranTotalCount = angsuranList.length;

    let sisaPokok = 0;
    let sisaTagihan = 0;
    let totalDibayar = 0;

    for (const a of angsuranList) {
      const dibayar = parseFloat(a.jumlah_dibayar || 0);
      totalDibayar += dibayar;
      if (a.status !== 'lunas') {
        sisaPokok += parseFloat(a.jumlah_pokok || 0);
        const totalA = parseFloat(a.total_angsuran || 0);
        sisaTagihan += Math.max(0, totalA - dibayar);
      }
    }

    if (plain.status === 'dicairkan') {
      jumlahPinjamanAktif++;
    } else if (plain.status === 'selesai') {
      jumlahPinjamanSelesai++;
    }

    if (['dicairkan', 'selesai'].includes(plain.status)) {
      totalPinjamanNominal += parseFloat(plain.jumlah_pinjaman || 0);
    }

    plain.summary = {
      angsuranLunasCount,
      angsuranTotalCount,
      sisaPokok: Math.round(sisaPokok * 100) / 100,
      sisaTagihan: Math.round(sisaTagihan * 100) / 100,
      totalDibayar: Math.round(totalDibayar * 100) / 100
    };

    return plain;
  });

  // 4. Riwayat Angsuran Lengkap
  const angsuranRows = await Angsuran.findAll({
    where: { anggota_id: anggotaId },
    include: [{
      model: Pinjaman,
      as: 'pinjaman',
      attributes: ['pinjaman_id', 'nomor_pinjaman', 'jumlah_pinjaman', 'status']
    }],
    order: [
      ['pinjaman_id', 'DESC'],
      ['angsuran_ke', 'ASC']
    ]
  });

  let sisaPokokPinjamanAktif = 0;
  let sisaTotalTagihanAktif = 0;
  let totalAngsuranDibayar = 0;

  const formattedAngsuran = angsuranRows.map(a => {
    const plain = a.toJSON();
    const dibayar = parseFloat(plain.jumlah_dibayar || 0);
    const totalA = parseFloat(plain.total_angsuran || 0);
    const sisa = Math.max(0, Math.round((totalA - dibayar) * 100) / 100);

    totalAngsuranDibayar += dibayar;

    // Sisa kewajiban hanya dihitung jika pinjamannya berstatus aktif ('dicairkan')
    if (plain.pinjaman?.status === 'dicairkan' && plain.status !== 'lunas') {
      sisaPokokPinjamanAktif += parseFloat(plain.jumlah_pokok || 0);
      sisaTotalTagihanAktif += sisa;
    }

    plain.sisa_angsuran = sisa;
    return plain;
  });

  return {
    anggota,
    ringkasan: {
      totalSimpananLunas,
      totalSimpananPokok: Math.round(totalSimpananPokok * 100) / 100,
      totalSimpananWajib: Math.round(totalSimpananWajib * 100) / 100,
      totalSimpananSukarela: Math.round(totalSimpananSukarela * 100) / 100,
      simpananPendingCount,
      totalPinjamanNominal: Math.round(totalPinjamanNominal * 100) / 100,
      sisaPokokPinjaman: Math.round(sisaPokokPinjamanAktif * 100) / 100,
      sisaTotalTagihan: Math.round(sisaTotalTagihanAktif * 100) / 100,
      totalAngsuranDibayar: Math.round(totalAngsuranDibayar * 100) / 100,
      jumlahPinjamanAktif,
      jumlahPinjamanSelesai,
      totalPinjamanDiajukan: pinjamanRows.length
    },
    simpanan: formattedSimpanan,
    pinjaman: formattedPinjaman,
    angsuran: formattedAngsuran
  };
}

/**
 * GET /api/buku-anggota
 * Mengambil buku anggota milik user login (Anggota) atau berdasarkan query ?anggota_id (Pengurus)
 */
exports.getBukuAnggotaSaya = async (req, res) => {
  try {
    const userRole = req.user.role;
    const userId = req.user.user_id || req.user.id;

    let targetAnggotaId = null;

    if (userRole === 'anggota') {
      // Anggota HANYA boleh mengakses data miliknya sendiri
      const anggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!anggota) {
        return res.status(404).json({ message: 'Data profil anggota tidak ditemukan.' });
      }
      targetAnggotaId = anggota.anggota_id;
    } else if (['bendahara', 'ketua', 'admin'].includes(userRole)) {
      if (req.query.anggota_id) {
        targetAnggotaId = parseInt(req.query.anggota_id, 10);
      } else {
        // Cek jika pengurus juga memiliki profil anggota
        const anggota = await Anggota.findOne({ where: { user_id: userId } });
        if (anggota) {
          targetAnggotaId = anggota.anggota_id;
        } else {
          return res.status(400).json({ message: 'Parameter query anggota_id wajib disertakan untuk pengurus.' });
        }
      }
    } else {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }

    const data = await fetchBukuAnggotaData(targetAnggotaId);
    if (!data) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    return res.json(data);
  } catch (error) {
    console.error('Get buku anggota error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};

/**
 * GET /api/buku-anggota/:id
 * Mengambil buku anggota berdasarkan ID (dengan validasi role & kepemilikan data)
 */
exports.getBukuAnggotaById = async (req, res) => {
  try {
    const requestedId = parseInt(req.params.id, 10);
    if (isNaN(requestedId)) {
      return res.status(400).json({ message: 'ID anggota tidak valid.' });
    }

    const userRole = req.user.role;
    const userId = req.user.user_id || req.user.id;

    if (userRole === 'anggota') {
      // Validasi ketat: anggota tidak boleh mengakses ID anggota lain
      const myAnggota = await Anggota.findOne({ where: { user_id: userId } });
      if (!myAnggota || myAnggota.anggota_id !== requestedId) {
        return res.status(403).json({ 
          message: 'Akses ditolak. Anda hanya diperbolehkan mengakses buku anggota milik Anda sendiri.' 
        });
      }
    } else if (!['bendahara', 'ketua', 'admin'].includes(userRole)) {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }

    const data = await fetchBukuAnggotaData(requestedId);
    if (!data) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    return res.json(data);
  } catch (error) {
    console.error('Get buku anggota by id error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan server.', error: error.message });
  }
};
