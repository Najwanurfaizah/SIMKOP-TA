const { PengunduranDiri, Anggota, User, Simpanan, Pinjaman, Angsuran, Notifikasi, sequelize } = require('../models');
const { sendNotificationEmail } = require('../services/emailService');
const { logActivity } = require('../services/activityLogService');
const { Op } = require('sequelize');

/**
 * Helper: Memeriksa apakah anggota memiliki kewajiban aktif atau tertunda di koperasi
 * (Pinjaman aktif/pending atau Angsuran belum lunas/sebagian/terlambat)
 */
const checkKewajibanAnggota = async (anggotaId) => {
  // 1. Cek Pinjaman dengan status aktif atau dalam proses
  const activeLoans = await Pinjaman.findAll({
    where: {
      anggota_id: anggotaId,
      status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui_ketua', 'dicairkan'] }
    },
    attributes: ['pinjaman_id', 'nomor_pinjaman', 'jumlah_pinjaman', 'status']
  });

  // 2. Cek Angsuran yang belum lunas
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
};

/**
 * Helper: Menghitung total hak pengembalian simpanan (Simpanan Pokok Lunas + Simpanan Wajib Lunas)
 */
const calculateHakPengembalian = async (anggotaId) => {
  const simpananPokokLunas = await Simpanan.sum('jumlah', {
    where: {
      anggota_id: anggotaId,
      jenis: 'pokok',
      status: 'lunas'
    }
  }) || 0;

  const simpananWajibLunas = await Simpanan.sum('jumlah', {
    where: {
      anggota_id: anggotaId,
      jenis: 'wajib',
      status: 'lunas'
    }
  }) || 0;

  const totalPengembalian = Math.round((parseFloat(simpananPokokLunas) + parseFloat(simpananWajibLunas)) * 100) / 100;

  return {
    simpanan_pokok_lunas: parseFloat(simpananPokokLunas),
    simpanan_wajib_lunas: parseFloat(simpananWajibLunas),
    simpanan_pokok: parseFloat(simpananPokokLunas),
    simpanan_wajib: parseFloat(simpananWajibLunas),
    total_pengembalian: totalPengembalian
  };
};

// 1. Ajukan pengunduran diri (Anggota)
exports.ajukan = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const anggota = await Anggota.findOne({ where: { user_id: userId } });

    if (!anggota || anggota.status_keanggotaan !== 'aktif') {
      return res.status(400).json({ message: 'Hanya anggota aktif yang dapat mengajukan pengunduran diri.' });
    }

    // Cek pengajuan ganda yang belum selesai / sudah disetujui
    const existing = await PengunduranDiri.findOne({
      where: {
        anggota_id: anggota.anggota_id,
        status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui'] }
      }
    });
    if (existing) {
      return res.status(400).json({ message: 'Anda sudah memiliki pengajuan pengunduran diri yang sedang aktif atau diproses.' });
    }

    // Cek kewajiban dari database
    const kewajibanCheck = await checkKewajibanAnggota(anggota.anggota_id);
    if (kewajibanCheck.hasKewajiban) {
      return res.status(400).json({
        message: kewajibanCheck.message,
        kewajiban: kewajibanCheck
      });
    }

    const { alasan, bank, bank_pengembalian, no_rekening, no_rekening_pengembalian, persetujuan_pemohon } = req.body;
    const bankTarget = (bank_pengembalian || bank || anggota.bank || '').trim();
    const rekeningTarget = (no_rekening_pengembalian || no_rekening || anggota.no_rekening || '').trim();

    if (!alasan || !alasan.trim()) {
      return res.status(400).json({ message: 'Alasan pengunduran diri wajib diisi.' });
    }
    if (!bankTarget) {
      return res.status(400).json({ message: 'Bank tujuan pengembalian simpanan wajib diisi.' });
    }
    if (!rekeningTarget) {
      return res.status(400).json({ message: 'Nomor rekening tujuan pengembalian wajib diisi.' });
    }
    if (!persetujuan_pemohon) {
      return res.status(400).json({ message: 'Persetujuan elektronik pemohon wajib dikonfirmasi.' });
    }

    const pengajuan = await PengunduranDiri.create({
      anggota_id: anggota.anggota_id,
      alasan: alasan.trim(),
      bank_pengembalian: bankTarget,
      no_rekening_pengembalian: rekeningTarget,
      tanggal_pengajuan: new Date(),
      status: 'diajukan'
    });

    const hakPengembalian = await calculateHakPengembalian(anggota.anggota_id);

    // Notifikasi ke Bendahara
    const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
    for (const b of bendaharaUsers) {
      await Notifikasi.create({
        user_id: b.user_id,
        judul: 'Pengajuan Pengunduran Diri',
        pesan: `${anggota.nama_lengkap} (${anggota.no_anggota || 'Anggota'}) mengajukan pengunduran diri.`,
        tipe: 'pengunduran_diri',
        link: `/pengunduran-diri/daftar`
      }).catch(err => console.error('Notifikasi Bendahara error:', err.message));
    }

    await logActivity({
      req,
      activityType: 'PENGUNDURAN_AJUKAN',
      description: `${anggota.nama_lengkap} mengajukan pengunduran diri`,
      referenceType: 'pengunduran_diri',
      referenceId: pengajuan.pengunduran_diri_id
    });

    res.status(201).json({
      message: 'Pengajuan pengunduran diri berhasil dikirim dan menunggu verifikasi Bendahara.',
      pengajuan: {
        ...pengajuan.toJSON(),
        id: pengajuan.pengunduran_diri_id,
        atas_nama: anggota.nama_lengkap
      },
      hak_pengembalian: hakPengembalian
    });
  } catch (error) {
    console.error('Ajukan pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat mengajukan pengunduran diri.' });
  }
};

// 2. Get status pengajuan anggota sendiri (Anggota)
exports.getStatus = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const anggota = await Anggota.findOne({ where: { user_id: userId } });
    if (!anggota) {
      return res.json({ pengajuan: [], hak_pengembalian: null, kewajiban: null });
    }

    const pengajuanList = await PengunduranDiri.findAll({
      where: { anggota_id: anggota.anggota_id },
      include: [
        { model: User, as: 'processor', attributes: ['user_id', 'nama_lengkap', 'email'] }
      ],
      order: [['created_at', 'DESC']]
    });

    const hakPengembalian = await calculateHakPengembalian(anggota.anggota_id);
    const kewajibanCheck = await checkKewajibanAnggota(anggota.anggota_id);

    const enriched = pengajuanList.map((p) => {
      let tahap = p.status;
      if (p.status === 'disetujui') {
        tahap = p.bukti_transfer ? 'selesai' : 'menunggu_transfer';
      }
      return {
        ...p.toJSON(),
        id: p.pengunduran_diri_id,
        atas_nama: anggota.nama_lengkap,
        tahap,
        hak_pengembalian: hakPengembalian,
        kewajiban: kewajibanCheck,
        total_simpanan_dikembalikan: hakPengembalian.total_pengembalian
      };
    });

    res.json({
      pengajuan: enriched,
      hak_pengembalian: hakPengembalian,
      kewajiban: kewajibanCheck
    });
  } catch (error) {
    console.error('Get status pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// 3. Get daftar seluruh pengajuan (Bendahara)
exports.getDaftar = async (req, res) => {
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

    // Perkaya data dengan kalkulasi finansial & kewajiban real-time
    const enriched = await Promise.all(
      pengajuanList.map(async (p) => {
        const hak = await calculateHakPengembalian(p.anggota_id);
        const kewajiban = await checkKewajibanAnggota(p.anggota_id);

        let tahap = p.status;
        if (p.status === 'disetujui') {
          tahap = p.bukti_transfer ? 'selesai' : 'menunggu_transfer';
        }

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
          tahap,
          total_simpanan_dikembalikan: hak.total_pengembalian
        };
      })
    );

    res.json({ pengajuan: enriched });
  } catch (error) {
    console.error('Get daftar pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// 4. Get detail pengajuan (Bendahara / Anggota)
exports.getDetail = async (req, res) => {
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
      return res.status(404).json({ message: 'Data pengajuan pengunduran diri tidak ditemukan.' });
    }

    // Role boundary: Anggota hanya dapat melihat pengajuannya sendiri
    if (req.user.role === 'anggota' && pengajuan.anggota?.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }

    const hakPengembalian = await calculateHakPengembalian(pengajuan.anggota_id);
    const kewajibanCheck = await checkKewajibanAnggota(pengajuan.anggota_id);

    let tahap = pengajuan.status;
    if (pengajuan.status === 'disetujui') {
      tahap = pengajuan.bukti_transfer ? 'selesai' : 'menunggu_transfer';
    }

    res.json({
      pengajuan: {
        ...pengajuan.toJSON(),
        id: pengajuan.pengunduran_diri_id,
        atas_nama: pengajuan.anggota?.nama_lengkap,
        hak_pengembalian: hakPengembalian,
        kewajiban: kewajibanCheck,
        tahap,
        total_simpanan_dikembalikan: hakPengembalian.total_pengembalian
      }
    });
  } catch (error) {
    console.error('Get detail pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// 5. Approve pengunduran diri (Bendahara)
exports.approve = async (req, res) => {
  try {
    const { catatan } = req.body;
    const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pengajuan) {
      return res.status(404).json({ message: 'Data pengajuan tidak ditemukan.' });
    }

    if (pengajuan.status !== 'diajukan' && pengajuan.status !== 'ditinjau') {
      return res.status(400).json({ message: `Pengajuan tidak dapat disetujui karena berstatus '${pengajuan.status}'.` });
    }

    // RE-VALIDASI KEWAJIBAN SAAT APPROVE
    const kewajibanCheck = await checkKewajibanAnggota(pengajuan.anggota_id);
    if (kewajibanCheck.hasKewajiban) {
      return res.status(400).json({
        message: `Persetujuan ditolak: ${kewajibanCheck.message}`,
        kewajiban: kewajibanCheck
      });
    }

    // Hitung hak pengembalian
    const hakPengembalian = await calculateHakPengembalian(pengajuan.anggota_id);
    const currentUserId = req.user.user_id || req.user.id;
    const now = new Date();

    const t = await sequelize.transaction();

    try {
      // 1. Update PengunduranDiri
      await pengajuan.update({
        status: 'disetujui',
        disetujui_oleh: currentUserId,
        tanggal_persetujuan: now,
        catatan: catatan ? catatan.trim() : 'Pengajuan disetujui. Menunggu transfer pengembalian dana simpanan oleh Bendahara.'
      }, { transaction: t });

      // 2. Update status keanggotaan sementara menjadi mengundurkan_diri
      // (User tetap aktif sampai transfer selesai diupload)
      await pengajuan.anggota.update({
        status_keanggotaan: 'mengundurkan_diri'
      }, { transaction: t });

      await t.commit();
    } catch (txErr) {
      await t.rollback();
      console.error('Approve transaction error:', txErr);
      return res.status(500).json({ message: 'Gagal memproses persetujuan pengunduran diri.' });
    }

    // Notifikasi ke Anggota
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

    await logActivity({
      req,
      activityType: 'PENGUNDURAN_APPROVE',
      description: `Bendahara menyetujui pengunduran diri ID #${pengajuan.pengunduran_diri_id} (${pengajuan.anggota?.nama_lengkap || ''})`,
      referenceType: 'pengunduran_diri',
      referenceId: pengajuan.pengunduran_diri_id
    });

    res.status(200).json({
      message: 'Pengajuan pengunduran diri berhasil disetujui. Silakan lakukan transfer pengembalian dana dan unggah bukti transfer.',
      pengajuan,
      hak_pengembalian: hakPengembalian
    });
  } catch (error) {
    console.error('Approve pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// 6. Upload Bukti Transfer & Finalisasi Pengunduran Diri (Bendahara)
exports.uploadBuktiTransfer = async (req, res) => {
  try {
    const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pengajuan) {
      return res.status(404).json({ message: 'Data pengajuan tidak ditemukan.' });
    }

    if (pengajuan.status !== 'disetujui') {
      return res.status(400).json({ message: 'Bukti transfer hanya dapat diunggah untuk pengajuan yang telah disetujui.' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'File bukti transfer wajib diunggah (JPG/PNG/PDF).' });
    }

    const hakPengembalian = await calculateHakPengembalian(pengajuan.anggota_id);
    const now = new Date();

    const t = await sequelize.transaction();

    try {
      // 1. Simpan bukti transfer pada PengunduranDiri
      await pengajuan.update({
        bukti_transfer: req.file.filename
      }, { transaction: t });

      // 2. Finalisasi status Anggota menjadi nonaktif dan simpan tanggal_keluar
      await pengajuan.anggota.update({
        status_keanggotaan: 'nonaktif',
        tanggal_keluar: now
      }, { transaction: t });

      // 3. Deaktivasi akun User anggota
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
      return res.status(500).json({ message: 'Gagal menyimpan bukti transfer dan menyelesaikan pengunduran diri.' });
    }

    // Notifikasi & Email ke Anggota
    const memberEmail = pengajuan.anggota?.user?.email;
    if (memberEmail) {
      sendNotificationEmail(
        memberEmail,
        'Pengunduran Diri Selesai — Bukti Pengembalian Simpanan',
        `<p>Halo <strong>${pengajuan.anggota.nama_lengkap}</strong>,</p>
         <p>Proses pengunduran diri Anda dari Koperasi Pegawai Negeri FT UNAND telah <strong>selesai diproses</strong>.</p>
         <p>Dana simpanan sebesar <strong>Rp ${hakPengembalian.total_pengembalian.toLocaleString('id-ID')}</strong> telah ditransfer ke rekening <strong>${pengajuan.bank_pengembalian} (${pengajuan.no_rekening_pengembalian})</strong>.</p>
         <p>Terima kasih atas partisipasi dan kontribusi Anda selama menjadi anggota koperasi.</p>`
      ).catch(e => console.log('Email non-blocking error:', e.message));
    }

    await logActivity({
      req,
      activityType: 'PENGUNDURAN_UPLOAD_BUKTI',
      description: `Bendahara mengunggah bukti transfer & menyelesaikan pengunduran diri ID #${pengajuan.pengunduran_diri_id}`,
      referenceType: 'pengunduran_diri',
      referenceId: pengajuan.pengunduran_diri_id
    });

    res.status(200).json({
      message: 'Bukti transfer berhasil diunggah. Pengunduran diri anggota telah selesai diproses.',
      pengajuan,
      hak_pengembalian: hakPengembalian
    });
  } catch (error) {
    console.error('Upload bukti transfer error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// 7. Reject pengunduran diri (Bendahara)
exports.reject = async (req, res) => {
  try {
    const { catatan } = req.body;
    const pengajuan = await PengunduranDiri.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pengajuan) {
      return res.status(404).json({ message: 'Data pengajuan tidak ditemukan.' });
    }

    if (pengajuan.status !== 'diajukan' && pengajuan.status !== 'ditinjau') {
      return res.status(400).json({ message: `Pengajuan tidak dapat ditolak karena berstatus '${pengajuan.status}'.` });
    }

    const currentUserId = req.user.user_id || req.user.id;
    const now = new Date();

    const t = await sequelize.transaction();

    try {
      await pengajuan.update({
        status: 'ditolak',
        disetujui_oleh: currentUserId,
        tanggal_persetujuan: now,
        catatan: catatan ? catatan.trim() : 'Pengajuan pengunduran diri ditolak oleh Bendahara.'
      }, { transaction: t });

      // Pastikan status keanggotaan tetap aktif
      await pengajuan.anggota.update({
        status_keanggotaan: 'aktif'
      }, { transaction: t });

      await t.commit();
    } catch (txErr) {
      await t.rollback();
      console.error('Reject transaction error:', txErr);
      return res.status(500).json({ message: 'Gagal memproses penolakan pengunduran diri.' });
    }

    // Notifikasi ke Anggota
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

    await logActivity({
      req,
      activityType: 'PENGUNDURAN_REJECT',
      description: `Bendahara menolak pengunduran diri ID #${pengajuan.pengunduran_diri_id}. Alasan: ${catatan || '-'}`,
      referenceType: 'pengunduran_diri',
      referenceId: pengajuan.pengunduran_diri_id
    });

    res.status(200).json({ message: 'Pengajuan pengunduran diri ditolak.', pengajuan });
  } catch (error) {
    console.error('Reject pengunduran diri error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
