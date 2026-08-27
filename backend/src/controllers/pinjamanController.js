const { Pinjaman, Anggota, Angsuran, User, Notifikasi, SystemSettings, Pencairan, Simpanan } = require('../models');
const { sendNotificationEmail } = require('../services/emailService');
const { Op } = require('sequelize');

// Ajukan pinjaman (Anggota)
exports.ajukanPinjaman = async (req, res) => {
  try {
    const { jumlah_pinjaman, tenor, tujuan } = req.body; // Removed bank, no_rekening here, moved to pencairan phase or using anggota's default
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });

    if (!anggota || anggota.status_keanggotaan !== 'aktif') {
      return res.status(400).json({ message: 'Anda bukan anggota aktif.' });
    }

    // Check membership duration (must be >= 6 months)
    if (anggota.tanggal_bergabung) {
      const tglBergabung = new Date(anggota.tanggal_bergabung);
      const sekarang = new Date();
      let bulan = (sekarang.getFullYear() - tglBergabung.getFullYear()) * 12;
      bulan -= tglBergabung.getMonth();
      bulan += sekarang.getMonth();

      if (bulan < 6) {
        return res.status(400).json({ message: 'Anda harus menjadi anggota aktif minimal 6 bulan untuk dapat mengajukan pinjaman.' });
      }
    } else {
      return res.status(400).json({ message: 'Data tanggal bergabung tidak valid.' });
    }

    // Check if member has at least 6 lunas Simpanan Wajib
    const countSimpananWajib = await Simpanan.count({
      where: {
        anggota_id: anggota.anggota_id,
        jenis: 'wajib',
        status: 'lunas'
      }
    });

    if (countSimpananWajib < 6) {
      return res.status(400).json({ message: `Anda baru memiliki ${countSimpananWajib} simpanan wajib yang lunas. Syarat pengajuan pinjaman adalah minimal 6 bulan simpanan.` });
    }

    // Check if there's an active loan
    const activeLoan = await Pinjaman.findOne({
      where: {
        anggota_id: anggota.anggota_id,
        status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui_ketua', 'dicairkan'] }
      }
    });

    if (activeLoan) {
      return res.status(400).json({ message: 'Anda masih memiliki pinjaman aktif atau dalam proses pengajuan.' });
    }

    // Determine loan type
    const previousLoans = await Pinjaman.count({
      where: { anggota_id: anggota.anggota_id, status: { [Op.in]: ['selesai', 'dicairkan'] } }
    });
    const jenisPinjaman = previousLoans > 0 ? 'berikutnya' : 'pertama';

    // Get max settings
    const maxAngsuranSetting = await SystemSettings.findOne({ where: { setting_key: 'max_lama_angsuran' } });
    const maxAngsuran = maxAngsuranSetting ? parseInt(maxAngsuranSetting.setting_value) : 36;

    const maxPinjamanSetting = await SystemSettings.findOne({ where: { setting_key: 'max_pinjaman' } });
    const maxPinjaman = maxPinjamanSetting ? parseFloat(maxPinjamanSetting.setting_value) : 50000000;

    if (tenor > maxAngsuran) {
      return res.status(400).json({ message: `Tenor maksimal ${maxAngsuran} bulan.` });
    }

    if (jumlah_pinjaman > maxPinjaman) {
      return res.status(400).json({ message: `Jumlah pinjaman maksimal Rp ${maxPinjaman.toLocaleString('id-ID')}.` });
    }

    // Generate nomor pinjaman
    const lastPinjaman = await Pinjaman.findOne({ order: [['pinjaman_id', 'DESC']] });
    const nextNum = lastPinjaman ? lastPinjaman.pinjaman_id + 1 : 1;
    const nomorPinjaman = `PNJ-${new Date().getFullYear()}-${String(nextNum).padStart(5, '0')}`;

    const pinjaman = await Pinjaman.create({
      anggota_id: anggota.anggota_id,
      nomor_pinjaman: nomorPinjaman,
      jumlah_pinjaman,
      jenis_pinjaman: jenisPinjaman,
      tenor,
      tujuan,
      status: 'diajukan',
      tanggal_pengajuan: new Date()
    });

    // Notify bendahara
    const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
    for (const b of bendaharaUsers) {
      await Notifikasi.create({
        user_id: b.user_id,
        judul: 'Pengajuan Pinjaman Baru',
        pesan: `${anggota.nama_lengkap} mengajukan pinjaman sebesar Rp ${jumlah_pinjaman.toLocaleString('id-ID')}`,
        tipe: 'pinjaman',
        link: `/pinjaman/review/${pinjaman.pinjaman_id}`
      });
    }

    res.status(201).json({ message: 'Pengajuan pinjaman berhasil.', pinjaman });
  } catch (error) {
    console.error('Ajukan pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get pinjaman anggota
exports.getPinjaman = async (req, res) => {
  try {
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });
    const pinjaman = await Pinjaman.findAll({
      where: { anggota_id: anggota.anggota_id },
      order: [['created_at', 'DESC']]
    });
    res.json({ pinjaman });
  } catch (error) {
    console.error('Get pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get detail pinjaman
exports.getDetail = async (req, res) => {
  try {
    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [
        { model: Anggota, as: 'anggota', include: [{ model: User, as: 'user', attributes: ['email'] }] },
        { model: Angsuran, as: 'angsuran', order: [['angsuran_ke', 'ASC']] },
        { model: Pencairan, as: 'pencairan' },
        { model: User, as: 'reviewer', attributes: ['email'] },
        { model: User, as: 'approver', attributes: ['email'] }
      ]
    });

    if (!pinjaman) {
      return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });
    }

    res.json({ pinjaman });
  } catch (error) {
    console.error('Get detail error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get all pinjaman for review (Bendahara)
exports.getDaftarPinjaman = async (req, res) => {
  try {
    const { status, search } = req.query;
    const where = {};
    if (status) where.status = status;

    const include = [{
      model: Anggota, as: 'anggota',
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

    const pinjaman = await Pinjaman.findAll({ where, include, order: [['tanggal_pengajuan', 'DESC']] });
    res.json({ pinjaman });
  } catch (error) {
    console.error('Get daftar pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Review pinjaman (Bendahara)
exports.reviewPinjaman = async (req, res) => {
  try {
    const { catatan, action } = req.body; // action: 'tolak' atau 'teruskan'
    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota' }]
    });

    if (!pinjaman) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });

    if (action === 'tolak') {
      await pinjaman.update({
        status: 'ditolak_bendahara',
        catatan_bendahara: catatan,
        rejected_by: req.user.id,
        catatan_penolakan: catatan
      });
      return res.json({ message: 'Pinjaman ditolak oleh Bendahara.', pinjaman });
    }

    // Teruskan ke ketua
    await pinjaman.update({
      status: 'ditinjau',
      catatan_bendahara: catatan,
      reviewed_by: req.user.id,
      tanggal_review: new Date()
    });

    // Notify ketua
    const ketuaUsers = await User.findAll({ where: { role_id: 3 } });
    for (const k of ketuaUsers) {
      await Notifikasi.create({
        user_id: k.user_id,
        judul: 'Pinjaman Menunggu Persetujuan',
        pesan: `Pinjaman ${pinjaman.nomor_pinjaman} oleh ${pinjaman.anggota.nama_lengkap} menunggu persetujuan Anda.`,
        tipe: 'pinjaman',
        link: `/pinjaman/approve/${pinjaman.pinjaman_id}`
      });
    }

    res.json({ message: 'Pinjaman berhasil ditinjau dan diteruskan ke Ketua.', pinjaman });
  } catch (error) {
    console.error('Review pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Approve pinjaman (Ketua)
exports.approvePinjaman = async (req, res) => {
  try {
    const { catatan, tanda_tangan } = req.body;
    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pinjaman) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });

    await pinjaman.update({
      status: 'disetujui_ketua',
      catatan_ketua: catatan,
      tanda_tangan_ketua: tanda_tangan,
      approved_by: req.user.id,
      tanggal_persetujuan: new Date()
    });

    // Notify anggota
    await Notifikasi.create({
      user_id: pinjaman.anggota.user.user_id,
      judul: 'Pinjaman Disetujui',
      pesan: `Pinjaman ${pinjaman.nomor_pinjaman} Anda telah disetujui oleh Ketua.`,
      tipe: 'pinjaman',
      link: `/pinjaman/${pinjaman.pinjaman_id}`
    });

    // Notify bendahara for disbursement
    const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
    for (const b of bendaharaUsers) {
      await Notifikasi.create({
        user_id: b.user_id,
        judul: 'Pinjaman Perlu Dicairkan',
        pesan: `Pinjaman ${pinjaman.nomor_pinjaman} telah disetujui dan perlu pencairan.`,
        tipe: 'pinjaman',
        link: `/pinjaman/pencairan/${pinjaman.pinjaman_id}`
      });
    }

    await sendNotificationEmail(
      pinjaman.anggota.user.email,
      'Pinjaman Disetujui',
      `<p>Pinjaman ${pinjaman.nomor_pinjaman} sebesar Rp ${parseFloat(pinjaman.jumlah_pinjaman).toLocaleString('id-ID')} telah disetujui.</p>`
    );

    res.json({ message: 'Pinjaman berhasil disetujui.', pinjaman });
  } catch (error) {
    console.error('Approve pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Reject pinjaman (Ketua)
exports.rejectPinjaman = async (req, res) => {
  try {
    const { catatan } = req.body;
    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pinjaman) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });

    await pinjaman.update({
      status: 'ditolak_ketua',
      catatan_ketua: catatan,
      rejected_by: req.user.id,
      catatan_penolakan: catatan
    });

    await Notifikasi.create({
      user_id: pinjaman.anggota.user.user_id,
      judul: 'Pinjaman Ditolak',
      pesan: `Pinjaman ${pinjaman.nomor_pinjaman} ditolak. Alasan: ${catatan || '-'}`,
      tipe: 'pinjaman',
      link: `/pinjaman/${pinjaman.pinjaman_id}`
    });

    await sendNotificationEmail(
      pinjaman.anggota.user.email,
      'Pinjaman Ditolak',
      `<p>Pinjaman ${pinjaman.nomor_pinjaman} telah ditolak.</p><p><strong>Alasan:</strong> ${catatan || '-'}</p>`
    );

    res.json({ message: 'Pinjaman ditolak oleh Ketua.', pinjaman });
  } catch (error) {
    console.error('Reject pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Cairkan pinjaman (Bendahara)
exports.cairkanPinjaman = async (req, res) => {
  try {
    const { bank_tujuan, no_rekening_tujuan, keterangan } = req.body;
    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pinjaman) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });
    if (pinjaman.status !== 'disetujui_ketua') {
      return res.status(400).json({ message: 'Pinjaman belum disetujui ketua.' });
    }

    // Create pencairan record
    await Pencairan.create({
      pinjaman_id: pinjaman.pinjaman_id,
      tanggal_pencairan: new Date(),
      jumlah_pencairan: pinjaman.jumlah_pinjaman,
      bank_tujuan: bank_tujuan || pinjaman.anggota.bank,
      no_rekening_tujuan: no_rekening_tujuan || pinjaman.anggota.no_rekening,
      status: 'dicairkan',
      dicairkan_oleh: req.user.id,
      keterangan
    });

    await pinjaman.update({
      status: 'dicairkan'
    });

    // Get jasa pinjaman from settings
    const jasaSetting = await SystemSettings.findOne({ where: { setting_key: 'jasa_pinjaman_persen' } });
    const jasaPersen = jasaSetting ? parseFloat(jasaSetting.setting_value) : 1.5;

    // Generate angsuran schedule
    const jumlahPokokTotal = parseFloat(pinjaman.jumlah_pinjaman);
    const totalJasa = (jumlahPokokTotal * jasaPersen / 100) * pinjaman.tenor;
    
    const angsuranPokok = jumlahPokokTotal / pinjaman.tenor;
    const angsuranJasa = totalJasa / pinjaman.tenor;
    const totalAngsuran = angsuranPokok + angsuranJasa;

    for (let i = 1; i <= pinjaman.tenor; i++) {
      const jatuhTempo = new Date();
      jatuhTempo.setMonth(jatuhTempo.getMonth() + i);

      await Angsuran.create({
        pinjaman_id: pinjaman.pinjaman_id,
        anggota_id: pinjaman.anggota_id,
        angsuran_ke: i,
        jumlah_pokok: Math.round(angsuranPokok),
        jumlah_jasa: Math.round(angsuranJasa),
        total_angsuran: Math.round(totalAngsuran),
        jatuh_tempo: jatuhTempo,
        status: 'belum_bayar'
      });
    }

    // Notify anggota
    await Notifikasi.create({
      user_id: pinjaman.anggota.user.user_id,
      judul: 'Pinjaman Dicairkan',
      pesan: `Pinjaman ${pinjaman.nomor_pinjaman} telah dicairkan sebesar Rp ${jumlahPokokTotal.toLocaleString('id-ID')}.`,
      tipe: 'pinjaman',
      link: `/pinjaman/${pinjaman.pinjaman_id}`
    });

    await sendNotificationEmail(
      pinjaman.anggota.user.email,
      'Pinjaman Dicairkan',
      `<p>Pinjaman ${pinjaman.nomor_pinjaman} telah dicairkan sebesar Rp ${jumlahPokokTotal.toLocaleString('id-ID')}.</p>
       <p>Angsuran per bulan: Rp ${Math.round(totalAngsuran).toLocaleString('id-ID')} selama ${pinjaman.tenor} bulan.</p>`
    );

    res.json({ message: 'Pinjaman berhasil dicairkan.', pinjaman });
  } catch (error) {
    console.error('Cairkan pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get pinjaman menunggu approval (Ketua)
exports.getPinjamanMenunggu = async (req, res) => {
  try {
    const pinjaman = await Pinjaman.findAll({
      where: { status: 'ditinjau' },
      include: [{
        model: Anggota, as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota', 'nip_nik'],
        include: [{ model: User, as: 'user', attributes: ['email'] }]
      }],
      order: [['tanggal_pengajuan', 'ASC']]
    });
    res.json({ pinjaman });
  } catch (error) {
    console.error('Get pinjaman menunggu error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
