const { Pinjaman, Anggota, Angsuran, User, Notifikasi, SystemSettings, Pencairan, Simpanan, Transaksi, sequelize } = require('../models');
const { sendNotificationEmail } = require('../services/emailService');
const { logActivity } = require('../services/activityLogService');
const { Op } = require('sequelize');

// Ajukan pinjaman (Anggota)
exports.ajukanPinjaman = async (req, res) => {
  try {
    const { jumlah_pinjaman, tenor, tujuan, persetujuan_pemohon } = req.body;
    const anggota = await Anggota.findOne({ where: { user_id: req.user.user_id || req.user.id } });

    if (!anggota || anggota.status_keanggotaan !== 'aktif') {
      return res.status(400).json({ message: 'Anda bukan anggota aktif.' });
    }

    if (!persetujuan_pemohon) {
      return res.status(400).json({ message: 'Persetujuan elektronik pemohon wajib dikonfirmasi.' });
    }

    const nominalPengajuan = parseFloat(jumlah_pinjaman);
    const tenorPengajuan = parseInt(tenor, 10);

    if (isNaN(nominalPengajuan) || nominalPengajuan <= 0) {
      return res.status(400).json({ message: 'Nominal pinjaman tidak valid.' });
    }

    if (isNaN(tenorPengajuan) || tenorPengajuan <= 0) {
      return res.status(400).json({ message: 'Tenor pinjaman tidak valid.' });
    }

    // 1. Check membership duration (must be >= 6 months)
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

    // 2. Check if member has at least 6 lunas Simpanan Wajib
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

    // 3. Check for in-progress / pending loan applications
    const pendingLoan = await Pinjaman.findOne({
      where: {
        anggota_id: anggota.anggota_id,
        status: { [Op.in]: ['diajukan', 'ditinjau', 'disetujui_ketua'] }
      }
    });

    if (pendingLoan) {
      return res.status(400).json({ message: 'Anda masih memiliki pengajuan pinjaman yang sedang dalam proses verifikasi atau persetujuan.' });
    }

    // 4. Query active loan and loan history
    const activeLoan = await Pinjaman.findOne({
      where: {
        anggota_id: anggota.anggota_id,
        status: 'dicairkan'
      }
    });

    const completedLoansCount = await Pinjaman.count({
      where: {
        anggota_id: anggota.anggota_id,
        status: 'selesai'
      }
    });

    const isPns = anggota.status_kepegawaian === 'pns';
    const maxPlafondPegawai = isPns ? 40000000 : 20000000;
    const maxTenorPegawai = isPns ? 40 : 30;

    let jenisPinjaman;
    let pinjamanSebelumnyaId = null;
    let sisaPinjamanLama = 0;
    let danaRisiko = 0;
    let jumlahDitransfer = nominalPengajuan;

    // 5. Determine Loan Category & Validation
    if (activeLoan) {
      // Sesuai Ketentuan Poin 3 Formulir Pinjaman KPRI FT UNAND:
      // "Pinjaman tidak dapat diperbaharui/diperpanjang sebelum pinjaman lunas."
      if (activeLoan.jenis_pinjaman === 'pertama' || completedLoansCount === 0) {
        return res.status(400).json({
          message: 'Sesuai ketentuan KPRI FT UNAND, pinjaman pertama tidak dapat diperbaharui/diperpanjang sebelum pinjaman lunas.'
        });
      }

      // PERPANJANGAN: Member has an active loan (pinjaman kedua atau seterusnya)
      const countLunas = await Angsuran.count({
        where: {
          pinjaman_id: activeLoan.pinjaman_id,
          status: 'lunas'
        }
      });

      if (countLunas < 3) {
        return res.status(400).json({
          message: `Perpanjangan pinjaman hanya dapat diajukan apabila sudah melunasi minimal 3 kali angsuran (saat ini baru ${countLunas} kali angsuran lunas).`
        });
      }

      // Check limits based on employment status
      if (tenorPengajuan > maxTenorPegawai) {
        return res.status(400).json({
          message: `Tenor maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah ${maxTenorPegawai} bulan.`
        });
      }

      if (nominalPengajuan > maxPlafondPegawai) {
        return res.status(400).json({
          message: `Jumlah pinjaman maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah Rp ${maxPlafondPegawai.toLocaleString('id-ID')}.`
        });
      }

      jenisPinjaman = 'perpanjangan';
      pinjamanSebelumnyaId = activeLoan.pinjaman_id;

      // Calculate sisa pinjaman lama (sum of unpaid principal from active loan)
      const unpaidAngsuran = await Angsuran.findAll({
        where: {
          pinjaman_id: activeLoan.pinjaman_id,
          status: { [Op.ne]: 'lunas' }
        }
      });

      sisaPinjamanLama = 0;
      unpaidAngsuran.forEach(a => {
        sisaPinjamanLama += parseFloat(a.jumlah_pokok || 0);
      });
      sisaPinjamanLama = Math.round(sisaPinjamanLama * 100) / 100;

      // Calculate Dana Risiko (1% of new loan amount)
      const danaRisikoSetting = await SystemSettings.findOne({ where: { setting_key: 'dana_risiko_persen' } });
      const danaRisikoPersen = danaRisikoSetting ? parseFloat(danaRisikoSetting.setting_value) : 1;
      danaRisiko = Math.round((nominalPengajuan * (danaRisikoPersen / 100)) * 100) / 100;

      // Calculate Net Disbursed Amount
      jumlahDitransfer = Math.round((nominalPengajuan - sisaPinjamanLama - danaRisiko) * 100) / 100;

      if (jumlahDitransfer <= 0) {
        return res.status(400).json({
          message: `Jumlah pinjaman baru (Rp ${nominalPengajuan.toLocaleString('id-ID')}) harus lebih besar dari sisa pinjaman lama (Rp ${sisaPinjamanLama.toLocaleString('id-ID')}) ditambah dana risiko (Rp ${danaRisiko.toLocaleString('id-ID')}).`
        });
      }

    } else if (completedLoansCount === 0) {
      // PINJAMAN PERTAMA: Never had a loan before
      jenisPinjaman = 'pertama';

      if (tenorPengajuan > 10) {
        return res.status(400).json({ message: 'Tenor pinjaman pertama maksimal 10 bulan.' });
      }

      if (nominalPengajuan > 5000000) {
        return res.status(400).json({ message: 'Jumlah pinjaman pertama maksimal Rp 5.000.000.' });
      }

    } else if (completedLoansCount === 1) {
      // PINJAMAN KEDUA: Exactly 1 completed loan in history
      jenisPinjaman = 'berikutnya';

      if (tenorPengajuan > 10) {
        return res.status(400).json({ message: 'Tenor pinjaman kedua maksimal 10 bulan.' });
      }

      if (nominalPengajuan > 10000000) {
        return res.status(400).json({ message: 'Jumlah pinjaman kedua maksimal Rp 10.000.000.' });
      }

    } else {
      // PINJAMAN KETIGA DAN SETERUSNYA (>= 2 completed loans in history)
      jenisPinjaman = 'berikutnya';

      if (tenorPengajuan > maxTenorPegawai) {
        return res.status(400).json({
          message: `Tenor maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah ${maxTenorPegawai} bulan.`
        });
      }

      if (nominalPengajuan > maxPlafondPegawai) {
        return res.status(400).json({
          message: `Jumlah pinjaman maksimal untuk pegawai ${isPns ? 'PNS' : 'Non-PNS'} adalah Rp ${maxPlafondPegawai.toLocaleString('id-ID')}.`
        });
      }
    }

    // Generate nomor pinjaman
    const lastPinjaman = await Pinjaman.findOne({ order: [['pinjaman_id', 'DESC']] });
    const nextNum = lastPinjaman ? lastPinjaman.pinjaman_id + 1 : 1;
    const nomorPinjaman = `PNJ-${new Date().getFullYear()}-${String(nextNum).padStart(5, '0')}`;

    const pinjaman = await Pinjaman.create({
      anggota_id: anggota.anggota_id,
      nomor_pinjaman: nomorPinjaman,
      jumlah_pinjaman: nominalPengajuan,
      jenis_pinjaman: jenisPinjaman,
      pinjaman_sebelumnya_id: pinjamanSebelumnyaId,
      sisa_pinjaman_lama: sisaPinjamanLama,
      dana_risiko: danaRisiko,
      jumlah_ditransfer: jumlahDitransfer,
      tenor: tenorPengajuan,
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
        pesan: `${anggota.nama_lengkap} mengajukan pinjaman (${jenisPinjaman}) sebesar Rp ${nominalPengajuan.toLocaleString('id-ID')}`,
        tipe: 'pinjaman',
        link: `/pinjaman/${pinjaman.pinjaman_id}`
      }).catch(err => console.error('Notifikasi bendahara error:', err.message));
    }

    await logActivity({
      req,
      activityType: 'PINJAMAN_AJUKAN',
      description: `${anggota.nama_lengkap} mengajukan pinjaman ${nomorPinjaman} (${jenisPinjaman}) sebesar Rp ${nominalPengajuan.toLocaleString('id-ID')}`,
      referenceType: 'pinjaman',
      referenceId: pinjaman.pinjaman_id
    });

    return res.status(201).json({ message: 'Pengajuan pinjaman berhasil.', pinjaman });
  } catch (error) {
    console.error('Ajukan pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get pinjaman anggota
exports.getPinjaman = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const anggota = await Anggota.findOne({ where: { user_id: userId } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }
    const pinjaman = await Pinjaman.findAll({
      where: { anggota_id: anggota.anggota_id },
      include: [{ model: Angsuran, as: 'angsuran' }],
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
        { 
          model: Anggota, 
          as: 'anggota', 
          include: [{ model: User, as: 'user', attributes: ['user_id', 'email', 'nama_lengkap'] }] 
        },
        {
          model: Pinjaman,
          as: 'pinjaman_sebelumnya',
          attributes: ['pinjaman_id', 'nomor_pinjaman', 'jumlah_pinjaman', 'tenor', 'status', 'jenis_pinjaman']
        },
        { 
          model: Angsuran, 
          as: 'angsuran'
        },
        { model: Pencairan, as: 'pencairan' },
        { 
          model: User, 
          as: 'reviewer', 
          attributes: ['user_id', 'email', 'nama_lengkap'],
          include: [{ model: Anggota, as: 'anggota', attributes: ['anggota_id', 'nama_lengkap', 'nip_nik'] }]
        },
        { 
          model: User, 
          as: 'approver', 
          attributes: ['user_id', 'email', 'nama_lengkap'],
          include: [{ model: Anggota, as: 'anggota', attributes: ['anggota_id', 'nama_lengkap', 'nip_nik', 'pangkat_golongan', 'jabatan'] }]
        }
      ],
      order: [
        [{ model: Angsuran, as: 'angsuran' }, 'angsuran_ke', 'ASC']
      ]
    });

    if (!pinjaman) {
      return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });
    }

    if (req.user.role === 'anggota') {
      const currentUserId = req.user.user_id || req.user.id;
      const anggota = await Anggota.findOne({ where: { user_id: currentUserId } });
      if (!anggota || pinjaman.anggota_id !== anggota.anggota_id) {
        return res.status(403).json({ message: 'Anda tidak memiliki akses ke data pinjaman ini.' });
      }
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
      include: [{ 
        model: Anggota, 
        as: 'anggota',
        include: [{ model: User, as: 'user' }]
      }]
    });

    if (!pinjaman) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });

    // Strict state guard: Bendahara only reviews if status is 'diajukan'
    if (pinjaman.status !== 'diajukan') {
      return res.status(400).json({ 
        message: `Pinjaman tidak dapat ditinjau karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Hanya pinjaman berstatus "diajukan" yang dapat ditinjau oleh Bendahara.` 
      });
    }

    const userId = req.user?.user_id || req.user?.id;

    if (action === 'tolak') {
      await pinjaman.update({
        status: 'ditolak_bendahara',
        catatan_bendahara: catatan,
        rejected_by: userId,
        catatan_penolakan: catatan
      });

      // Send in-app notification to member
      const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
      if (memberUserId) {
        await Notifikasi.create({
          user_id: memberUserId,
          judul: 'Pengajuan Pinjaman Ditolak',
          pesan: `Pengajuan pinjaman ${pinjaman.nomor_pinjaman} ditolak oleh Bendahara. Alasan: ${catatan || '-'}`,
          tipe: 'pinjaman',
          link: `/pinjaman/${pinjaman.pinjaman_id}`
        }).catch(err => console.error('Notifikasi anggota error:', err.message));
      }

      // Send email notification to member
      const memberEmail = pinjaman.anggota?.user?.email;
      if (memberEmail) {
        sendNotificationEmail(
          memberEmail,
          'Pengajuan Pinjaman Ditolak oleh Bendahara',
          `<p>Pengajuan pinjaman <strong>${pinjaman.nomor_pinjaman}</strong> sebesar <strong>Rp ${parseFloat(pinjaman.jumlah_pinjaman).toLocaleString('id-ID')}</strong> telah ditolak oleh Bendahara.</p>
           <p><strong>Alasan Penolakan:</strong> ${catatan || '-'}</p>`
        ).catch(err => console.error('Email error:', err.message));
      }

      await logActivity({
        req,
        activityType: 'PINJAMAN_TOLAK_BENDAHARA',
        description: `Bendahara menolak pinjaman ${pinjaman.nomor_pinjaman}. Alasan: ${catatan || '-'}`,
        referenceType: 'pinjaman',
        referenceId: pinjaman.pinjaman_id
      });

      return res.json({ message: 'Pinjaman ditolak oleh Bendahara.', pinjaman });
    }

    // Teruskan ke ketua
    await pinjaman.update({
      status: 'ditinjau',
      catatan_bendahara: catatan,
      reviewed_by: userId,
      tanggal_review: new Date()
    });

    // Notify ketua
    const ketuaUsers = await User.findAll({ where: { role_id: 3 } });
    for (const k of ketuaUsers) {
      await Notifikasi.create({
        user_id: k.user_id,
        judul: 'Pinjaman Menunggu Persetujuan',
        pesan: `Pinjaman ${pinjaman.nomor_pinjaman} oleh ${pinjaman.anggota?.nama_lengkap || 'Anggota'} menunggu persetujuan Anda.`,
        tipe: 'pinjaman',
        link: `/pinjaman/${pinjaman.pinjaman_id}`
      }).catch(err => console.error('Notifikasi ketua error:', err.message));
    }

    await logActivity({
      req,
      activityType: 'PINJAMAN_TERUSKAN_KETUA',
      description: `Bendahara meneruskan pinjaman ${pinjaman.nomor_pinjaman} ke Ketua`,
      referenceType: 'pinjaman',
      referenceId: pinjaman.pinjaman_id
    });

    res.json({ message: 'Pinjaman berhasil ditinjau dan diteruskan ke Ketua.', pinjaman });
  } catch (error) {
    console.error('Review pinjaman error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Approve pinjaman (Ketua)
exports.approvePinjaman = async (req, res) => {
  try {
    const { catatan } = req.body;
    console.log(`[APPROVE PINJAMAN] Received request for ID ${req.params.id} from user ${req.user?.user_id || req.user?.id}`);

    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pinjaman) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });

    // Strict state guard: Ketua can only approve if status is 'ditinjau' (already reviewed by Bendahara)
    if (pinjaman.status !== 'ditinjau') {
      return res.status(400).json({ 
        message: `Pinjaman tidak dapat disetujui karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Hanya pinjaman berstatus "ditinjau" (telah diverifikasi Bendahara) yang dapat disetujui Ketua.` 
      });
    }

    await pinjaman.update({
      status: 'disetujui_ketua',
      catatan_ketua: catatan,
      approved_by: req.user.user_id || req.user.id,
      tanggal_persetujuan: new Date()
    });

    console.log(`[APPROVE PINJAMAN] Pinjaman ${pinjaman.pinjaman_id} status updated to disetujui_ketua`);

    // Notify anggota
    const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
    if (memberUserId) {
      await Notifikasi.create({
        user_id: memberUserId,
        judul: 'Pinjaman Disetujui',
        pesan: `Pinjaman ${pinjaman.nomor_pinjaman} Anda telah disetujui oleh Ketua.`,
        tipe: 'pinjaman',
        link: `/pinjaman/${pinjaman.pinjaman_id}`
      }).catch(err => console.error('Notifikasi anggota error:', err.message));
    }

    // Notify bendahara for disbursement
    const bendaharaUsers = await User.findAll({ where: { role_id: 2 } });
    for (const b of bendaharaUsers) {
      await Notifikasi.create({
        user_id: b.user_id,
        judul: 'Pinjaman Perlu Dicairkan',
        pesan: `Pinjaman ${pinjaman.nomor_pinjaman} telah disetujui dan perlu pencairan.`,
        tipe: 'pinjaman',
        link: `/pinjaman/${pinjaman.pinjaman_id}`
      }).catch(err => console.error('Notifikasi bendahara error:', err.message));
    }

    // Send email asynchronously without blocking the response
    const memberEmail = pinjaman.anggota?.user?.email;
    if (memberEmail) {
      sendNotificationEmail(
        memberEmail,
        'Pinjaman Disetujui',
        `<p>Pinjaman ${pinjaman.nomor_pinjaman} sebesar Rp ${parseFloat(pinjaman.jumlah_pinjaman).toLocaleString('id-ID')} telah disetujui.</p>`
      ).catch(err => console.error('Email error:', err.message));
    }

    await logActivity({
      req,
      activityType: 'PINJAMAN_APPROVE_KETUA',
      description: `Ketua menyetujui pinjaman ${pinjaman.nomor_pinjaman}`,
      referenceType: 'pinjaman',
      referenceId: pinjaman.pinjaman_id
    });

    return res.json({ message: 'Pinjaman berhasil disetujui.', pinjaman });
  } catch (error) {
    console.error('Approve pinjaman error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan server saat menyetujui pinjaman.' });
  }
};

// Reject pinjaman (Ketua)
exports.rejectPinjaman = async (req, res) => {
  try {
    const { catatan } = req.body;
    console.log(`[REJECT PINJAMAN] Received request for ID ${req.params.id} from user ${req.user?.user_id || req.user?.id}`);

    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }]
    });

    if (!pinjaman) return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });

    // Strict state guard: Ketua can only reject if status is 'ditinjau'
    if (pinjaman.status !== 'ditinjau') {
      return res.status(400).json({ 
        message: `Pinjaman tidak dapat ditolak karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Hanya pinjaman berstatus "ditinjau" yang dapat diproses oleh Ketua.` 
      });
    }

    await pinjaman.update({
      status: 'ditolak_ketua',
      catatan_ketua: catatan,
      rejected_by: req.user.user_id || req.user.id,
      catatan_penolakan: catatan
    });

    const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
    if (memberUserId) {
      await Notifikasi.create({
        user_id: memberUserId,
        judul: 'Pinjaman Ditolak',
        pesan: `Pinjaman ${pinjaman.nomor_pinjaman} ditolak. Alasan: ${catatan || '-'}`,
        tipe: 'pinjaman',
        link: `/pinjaman/${pinjaman.pinjaman_id}`
      }).catch(err => console.error('Notifikasi anggota error:', err.message));
    }

    const memberEmail = pinjaman.anggota?.user?.email;
    if (memberEmail) {
      sendNotificationEmail(
        memberEmail,
        'Pinjaman Ditolak',
        `<p>Pinjaman ${pinjaman.nomor_pinjaman} telah ditolak.</p><p><strong>Alasan:</strong> ${catatan || '-'}</p>`
      ).catch(err => console.error('Email error:', err.message));
    }

    await logActivity({
      req,
      activityType: 'PINJAMAN_TOLAK_KETUA',
      description: `Ketua menolak pinjaman ${pinjaman.nomor_pinjaman}. Alasan: ${catatan || '-'}`,
      referenceType: 'pinjaman',
      referenceId: pinjaman.pinjaman_id
    });

    return res.json({ message: 'Pinjaman ditolak oleh Ketua.', pinjaman });
  } catch (error) {
    console.error('Reject pinjaman error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan server saat menolak pinjaman.' });
  }
};

// Cairkan pinjaman (Bendahara)
exports.cairkanPinjaman = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { bank_tujuan, no_rekening_tujuan, keterangan } = req.body;
    const pinjaman = await Pinjaman.findByPk(req.params.id, {
      include: [{ model: Anggota, as: 'anggota', include: [{ model: User, as: 'user' }] }],
      transaction: t
    });

    if (!pinjaman) {
      await t.rollback();
      return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });
    }
    if (pinjaman.status === 'dicairkan') {
      await t.rollback();
      return res.status(400).json({ message: 'Pinjaman sudah dicairkan sebelumnya.' });
    }
    if (pinjaman.status !== 'disetujui_ketua') {
      await t.rollback();
      return res.status(400).json({ message: `Pinjaman belum disetujui ketua (status saat ini: ${pinjaman.status.replace(/_/g, ' ')}).` });
    }

    if (!req.file) {
      await t.rollback();
      return res.status(400).json({ message: 'Bukti transfer wajib diunggah sebelum pencairan.' });
    }

    const bukti_pencairan = `/uploads/pencairan/${req.file.filename}`;

    const isPerpanjangan = pinjaman.jenis_pinjaman === 'perpanjangan';
    const nominalPencairan = isPerpanjangan 
      ? parseFloat(pinjaman.jumlah_ditransfer !== null && pinjaman.jumlah_ditransfer !== undefined ? pinjaman.jumlah_ditransfer : pinjaman.jumlah_pinjaman)
      : parseFloat(pinjaman.jumlah_pinjaman);

    // Create pencairan record inside transaction
    await Pencairan.create({
      pinjaman_id: pinjaman.pinjaman_id,
      tanggal_pencairan: new Date(),
      jumlah_pencairan: nominalPencairan,
      bank_tujuan: bank_tujuan || pinjaman.anggota?.bank,
      no_rekening_tujuan: no_rekening_tujuan || pinjaman.anggota?.no_rekening,
      bukti_pencairan,
      status: 'dicairkan',
      dicairkan_oleh: req.user.user_id || req.user.id,
      keterangan
    }, { transaction: t });

    // Update status pinjaman to dicairkan
    await pinjaman.update({
      status: 'dicairkan'
    }, { transaction: t });

    // If perpanjangan, close previous loan & mark remaining unpaid installments as settled
    if (isPerpanjangan && pinjaman.pinjaman_sebelumnya_id) {
      await Pinjaman.update(
        { status: 'selesai' },
        { where: { pinjaman_id: pinjaman.pinjaman_sebelumnya_id }, transaction: t }
      );

      const unpaidOldAngsuran = await Angsuran.findAll({
        where: {
          pinjaman_id: pinjaman.pinjaman_sebelumnya_id,
          status: { [Op.ne]: 'lunas' }
        },
        transaction: t
      });

      for (const oldA of unpaidOldAngsuran) {
        await oldA.update({
          status: 'lunas',
          jumlah_dibayar: oldA.total_angsuran,
          tanggal_bayar: new Date(),
          keterangan: `Pelunasan via perpanjangan pinjaman ${pinjaman.nomor_pinjaman}`
        }, { transaction: t });
      }
    }

    // Get jasa pinjaman from settings (guaranteed 0.8 fallback)
    const jasaSetting = await SystemSettings.findOne({ where: { setting_key: 'jasa_pinjaman_persen' }, transaction: t });
    const jasaPersen = jasaSetting ? parseFloat(jasaSetting.setting_value) : 0.8;

    // Generate angsuran schedule based on new gross loan principal (jumlah_pinjaman)
    const jumlahPokokTotal = parseFloat(pinjaman.jumlah_pinjaman);
    const totalJasa = (jumlahPokokTotal * jasaPersen / 100) * pinjaman.tenor;
    
    const pokokPerBulan = Math.floor(jumlahPokokTotal / pinjaman.tenor);
    const sisaPokokPembagian = Math.round(jumlahPokokTotal - (pokokPerBulan * pinjaman.tenor));
    const angsuranJasa = Math.round(totalJasa / pinjaman.tenor);

    const baseDate = new Date();
    const baseYear = baseDate.getFullYear();
    const baseMonth = baseDate.getMonth();
    const baseDay = baseDate.getDate();

    for (let i = 1; i <= pinjaman.tenor; i++) {
      const totalMonth = baseMonth + i;
      const targetYear = baseYear + Math.floor(totalMonth / 12);
      const targetMonth = totalMonth % 12;

      // Determine max days in target month to prevent month overflow
      const maxDaysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
      const targetDay = Math.min(baseDay, maxDaysInTargetMonth);

      const mm = String(targetMonth + 1).padStart(2, '0');
      const dd = String(targetDay).padStart(2, '0');
      const jatuhTempoStr = `${targetYear}-${mm}-${dd}`;

      // Distribute rounding remainder onto the 1st installment so sum equals total principal precisely
      const currentPokok = (i === 1) ? (pokokPerBulan + sisaPokokPembagian) : pokokPerBulan;
      const totalAngsuranBulanIni = currentPokok + angsuranJasa;

      await Angsuran.create({
        pinjaman_id: pinjaman.pinjaman_id,
        anggota_id: pinjaman.anggota_id,
        angsuran_ke: i,
        jumlah_pokok: currentPokok,
        jumlah_jasa: angsuranJasa,
        total_angsuran: totalAngsuranBulanIni,
        jatuh_tempo: jatuhTempoStr,
        status: 'belum_bayar'
      }, { transaction: t });
    }

    await t.commit();

    // Notify anggota (outside transaction)
    const memberUserId = pinjaman.anggota?.user_id || pinjaman.anggota?.user?.user_id;
    if (memberUserId) {
      const nominalNotif = isPerpanjangan ? nominalPencairan : jumlahPokokTotal;
      await Notifikasi.create({
        user_id: memberUserId,
        judul: 'Pinjaman Dicairkan',
        pesan: `Pinjaman ${pinjaman.nomor_pinjaman} telah dicairkan sebesar Rp ${nominalNotif.toLocaleString('id-ID')}.`,
        tipe: 'pinjaman',
        link: `/pinjaman/${pinjaman.pinjaman_id}`
      }).catch(err => console.error('Notifikasi anggota error:', err.message));
    }

    const memberEmail = pinjaman.anggota?.user?.email;
    if (memberEmail) {
      sendNotificationEmail(
        memberEmail,
        'Pinjaman Dicairkan',
        `<p>Pinjaman ${pinjaman.nomor_pinjaman} telah dicairkan sebesar Rp ${(isPerpanjangan ? nominalPencairan : jumlahPokokTotal).toLocaleString('id-ID')}.</p>
         <p>Angsuran per bulan: Rp ${(pokokPerBulan + angsuranJasa).toLocaleString('id-ID')} selama ${pinjaman.tenor} bulan.</p>`
      ).catch(err => console.error('Email error:', err.message));
    }

    await logActivity({
      req,
      activityType: 'PINJAMAN_CAIRKAN',
      description: `Bendahara mencairkan pinjaman ${pinjaman.nomor_pinjaman} sebesar Rp ${nominalPencairan.toLocaleString('id-ID')}`,
      referenceType: 'pinjaman',
      referenceId: pinjaman.pinjaman_id
    });

    return res.json({ message: 'Pinjaman berhasil dicairkan.', pinjaman });
  } catch (error) {
    await t.rollback();
    console.error('Cairkan pinjaman error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan server saat mencairkan pinjaman.' });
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

// Batalkan pengajuan pinjaman oleh Anggota (hanya sebelum disetujui Ketua)
exports.batalkanPinjaman = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const anggota = await Anggota.findOne({ where: { user_id: userId } });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const pinjaman = await Pinjaman.findByPk(req.params.id);
    if (!pinjaman) {
      return res.status(404).json({ message: 'Data pinjaman tidak ditemukan.' });
    }

    if (pinjaman.anggota_id !== anggota.anggota_id) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk membatalkan pengajuan pinjaman ini.' });
    }

    if (!['diajukan', 'ditinjau'].includes(pinjaman.status)) {
      return res.status(400).json({
        message: `Pengajuan pinjaman tidak dapat dibatalkan karena status saat ini adalah "${pinjaman.status.replace(/_/g, ' ')}". Pembatalan hanya dapat dilakukan sebelum disetujui Ketua.`
      });
    }

    const prevStatus = pinjaman.status;
    const catatanBatal = req.body?.catatan && String(req.body.catatan).trim()
      ? String(req.body.catatan).trim()
      : 'Dibatalkan oleh pemohon sebelum persetujuan Ketua.';

    await pinjaman.update({
      status: 'dibatalkan',
      rejected_by: userId,
      catatan_penolakan: catatanBatal
    });

    // Notifikasi ke Bendahara (dan Ketua jika sudah diteruskan)
    const targetRoles = prevStatus === 'ditinjau' ? [2, 3] : [2];
    const pengurusUsers = await User.findAll({ where: { role_id: { [Op.in]: targetRoles } } });
    for (const u of pengurusUsers) {
      await Notifikasi.create({
        user_id: u.user_id,
        judul: 'Pengajuan Pinjaman Dibatalkan',
        pesan: `${anggota.nama_lengkap} membatalkan pengajuan pinjaman ${pinjaman.nomor_pinjaman}. Alasan: ${catatanBatal}`,
        tipe: 'pinjaman',
        link: `/pinjaman/${pinjaman.pinjaman_id}`
      }).catch(err => console.error('Notifikasi batal error:', err.message));
    }

    await logActivity({
      req,
      activityType: 'PINJAMAN_BATALKAN',
      description: `${anggota.nama_lengkap} membatalkan pengajuan pinjaman ${pinjaman.nomor_pinjaman}`,
      referenceType: 'pinjaman',
      referenceId: pinjaman.pinjaman_id
    });

    return res.json({ message: 'Pengajuan pinjaman berhasil dibatalkan.', pinjaman });
  } catch (error) {
    console.error('Batalkan pinjaman error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan server saat membatalkan pinjaman.' });
  }
};

// Get riwayat approval pinjaman (Ketua)
exports.getRiwayatApproval = async (req, res) => {
  try {
    const ketuaUserId = req.user.user_id || req.user.id;
    const pinjaman = await Pinjaman.findAll({
      where: { approved_by: ketuaUserId },
      include: [{
        model: Anggota, as: 'anggota',
        attributes: ['nama_lengkap', 'no_anggota', 'nip_nik'],
        include: [{ model: User, as: 'user', attributes: ['email'] }]
      }],
      order: [['tanggal_persetujuan', 'DESC']]
    });
    res.json({ pinjaman });
  } catch (error) {
    console.error('Get riwayat approval error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
