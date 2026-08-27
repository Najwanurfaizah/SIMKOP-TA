const { User, Anggota, AktivasiAkun, Role } = require('../models');
const { sendNotificationEmail } = require('../services/emailService');
const { Op } = require('sequelize');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const xlsx = require('xlsx');

// Get profil sendiri (Anggota atau Admin)
exports.getProfil = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, { attributes: ['email', 'role_id'] });
    const anggota = await Anggota.findOne({
      where: { user_id: req.user.id },
      include: [{ model: User, as: 'user', attributes: ['email'] }]
    });

    if (!anggota && user.role_id === 1) { // 1 for Anggota usually
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    res.json({ 
      anggota: anggota || { user: { email: user.email }, role_id: user.role_id, nama_lengkap: user.role_id === 2 ? 'Bendahara Koperasi' : 'Ketua Koperasi' } 
    });
  } catch (error) {
    console.error('Get profil error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Edit profil sendiri (Anggota atau Admin)
exports.editProfil = async (req, res) => {
  try {
    const { 
      nama_lengkap, tempat_lahir, tanggal_lahir, jenis_kelamin, 
      alamat, no_hp, no_telepon, jabatan, unit_kerja, pangkat_golongan,
      password
    } = req.body;
    
    const user = await User.findByPk(req.user.id);
    const anggota = await Anggota.findOne({ where: { user_id: req.user.id } });

    if (!anggota && user.role_id === 1) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    // Update anggota if exists
    if (anggota) {
      const updateData = {};
      if (nama_lengkap !== undefined) updateData.nama_lengkap = nama_lengkap;
      if (tempat_lahir !== undefined) updateData.tempat_lahir = tempat_lahir;
      if (tanggal_lahir !== undefined) updateData.tanggal_lahir = tanggal_lahir;
      if (jenis_kelamin !== undefined) updateData.jenis_kelamin = jenis_kelamin;
      if (alamat !== undefined) updateData.alamat = alamat;
      if (no_hp !== undefined || no_telepon !== undefined) updateData.no_hp = no_hp || no_telepon;
      if (jabatan !== undefined) updateData.jabatan = jabatan;
      if (unit_kerja !== undefined) updateData.unit_kerja = unit_kerja;
      if (pangkat_golongan !== undefined) updateData.pangkat_golongan = pangkat_golongan;
      
      if (req.file) {
        await user.update({ foto_profil: req.file.filename });
      }

      await anggota.update(updateData);
    } else if (req.file) {
       await user.update({ foto_profil: req.file.filename });
    }

    // Update password if provided
    if (password && password.trim() !== '') {
      const hashedPassword = await bcrypt.hash(password, 10);
      await user.update({ password: hashedPassword });
    }

    res.json({ message: 'Profil berhasil diperbarui.' });
  } catch (error) {
    console.error('Edit profil error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get daftar anggota aktif (Bendahara)
exports.getDaftarAnggota = async (req, res) => {
  try {
    const { search, status, page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (status) {
      where.status_keanggotaan = status;
    } else {
      where.status_keanggotaan = 'aktif';
    }

    if (search) {
      where[Op.or] = [
        { nama_lengkap: { [Op.like]: `%${search}%` } },
        { nip_nik: { [Op.like]: `%${search}%` } },
        { no_anggota: { [Op.like]: `%${search}%` } }
      ];
    }

    // Find Role ID for Anggota to ensure we filter correctly if needed
    // Assuming role_id 1 is ANGGOTA based on authController
    const { count, rows } = await Anggota.findAndCountAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['email'], required: false }], // user is optional for members who haven't activated
      order: [['nama_lengkap', 'ASC']],
      limit: parseInt(limit),
      offset
    });

    res.json({
      anggota: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get daftar anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get detail anggota (Bendahara)
exports.getDetailAnggota = async (req, res) => {
  try {
    const anggota = await Anggota.findByPk(req.params.id, {
      include: [
        { model: User, as: 'user', attributes: ['email'] },
      ]
    });

    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const AktivasiAkunModel = require('../models').AktivasiAkun;
    const aktivasi = await AktivasiAkunModel.findOne({
      where: { anggota_id: anggota.anggota_id, status: 'aktif' },
      order: [['created_at', 'DESC']]
    });

    res.json({ anggota, aktivasi });
  } catch (error) {
    console.error('Get detail anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Edit data anggota (Bendahara)
exports.editAnggota = async (req, res) => {
  try {
    const anggota = await Anggota.findByPk(req.params.id);
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const { nama_lengkap, tempat_lahir, tanggal_lahir, jenis_kelamin, alamat, no_hp, no_telepon, jabatan, unit_kerja, status_kepegawaian } = req.body;

    await anggota.update({
      nama_lengkap: nama_lengkap || anggota.nama_lengkap,
      tempat_lahir: tempat_lahir || anggota.tempat_lahir,
      tanggal_lahir: tanggal_lahir || anggota.tanggal_lahir,
      jenis_kelamin: jenis_kelamin || anggota.jenis_kelamin,
      alamat: alamat || anggota.alamat,
      no_hp: no_hp || no_telepon || anggota.no_hp,
      jabatan: jabatan || anggota.jabatan,
      unit_kerja: unit_kerja || anggota.unit_kerja,
      status_kepegawaian: status_kepegawaian || anggota.status_kepegawaian
    });

    res.json({ message: 'Data anggota berhasil diperbarui.', anggota });
  } catch (error) {
    console.error('Edit anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Tambah Anggota Lama (Bendahara)
exports.tambahAnggotaLama = async (req, res) => {
  try {
    const { email, nip_nik, nama_lengkap, status_kepegawaian } = req.body;

    // Check if NIP/NIK exists
    const existingNik = await Anggota.findOne({ where: { nip_nik } });
    if (existingNik) {
      return res.status(400).json({ message: 'NIP/NIK sudah terdaftar.' });
    }
    
    // Check if email exists in User
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
        return res.status(400).json({ message: 'Email sudah terdaftar.' });
    }

    // Generate nomor anggota with format AG-DDMM-XXXX
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const noAnggota = `AG-${dd}${mm}-${randomNum}`;

    // Create anggota (aktif)
    // Note: user_id is null initially. It gets set during activation.
    const anggota = await Anggota.create({
      nip_nik,
      nama_lengkap,
      no_anggota: noAnggota,
      status_kepegawaian: status_kepegawaian || 'pns',
      status_keanggotaan: 'aktif',
      tanggal_bergabung: new Date()
    });

    const activationToken = crypto.randomBytes(32).toString('hex');
    const activationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await AktivasiAkun.create({
      anggota_id: anggota.anggota_id,
      token_hash: activationToken,
      expires_at: activationExpires,
      status: 'aktif'
    });

    // Send email with activation link
    const appUrl = process.env.APP_URL || 'http://localhost:5173';
    const link = `${appUrl}/aktivasi/${activationToken}`;
    
    await sendNotificationEmail(
      email,
      'Aktivasi Akun SIMKOP Anda',
      `<h3>Halo ${nama_lengkap},</h3>
       <p>Akun keanggotaan koperasi Anda telah dibuat oleh pengurus.</p>
       <p>Silakan klik tautan di bawah ini untuk mengatur password dan mengaktifkan akun Anda:</p>
       <a href="${link}" style="display:inline-block;padding:10px 20px;background:#10b981;color:#fff;text-decoration:none;border-radius:5px;">Aktivasi Akun</a>
       <p>Tautan ini berlaku selama 7 hari.</p>`
    );

    res.status(201).json({ message: 'Anggota lama berhasil ditambahkan. Email aktivasi telah dikirim.' });
  } catch (error) {
    console.error('Tambah anggota lama error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Import Anggota Lama dari Excel (Bendahara)
exports.importAnggotaLamaExcel = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'File Excel tidak ditemukan.' });
    }

    const workbook = xlsx.read(req.file.buffer || require('fs').readFileSync(req.file.path), { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(sheet);

    if (!data || data.length === 0) {
      return res.status(400).json({ message: 'File Excel kosong atau format tidak sesuai.' });
    }

    let successCount = 0;
    let failedCount = 0;
    const errors = [];

    const appUrl = process.env.APP_URL || 'http://localhost:5173';

    for (const [index, row] of data.entries()) {
      try {
        const { email, nip_nik, nama_lengkap, status_kepegawaian, no_hp } = row;
        
        if (!nip_nik || !nama_lengkap || !email) {
          throw new Error('Kolom nip_nik, nama_lengkap, atau email kosong.');
        }

        // Check if NIP/NIK exists
        const existingNik = await Anggota.findOne({ where: { nip_nik: String(nip_nik) } });
        if (existingNik) throw new Error('NIP/NIK sudah terdaftar.');
        
        // Check if email exists
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) throw new Error('Email sudah terdaftar.');

        // Generate nomor anggota
        const now = new Date();
        const dd = String(now.getDate()).padStart(2, '0');
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const noAnggota = `AG-${dd}${mm}-${randomNum}`;

        const anggota = await Anggota.create({
          nip_nik: String(nip_nik),
          nama_lengkap,
          no_anggota: noAnggota,
          status_kepegawaian: status_kepegawaian || 'pns',
          no_hp: no_hp ? String(no_hp) : null,
          status_keanggotaan: 'aktif',
          tanggal_bergabung: new Date()
        });

        const activationToken = crypto.randomBytes(32).toString('hex');
        const activationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        await AktivasiAkun.create({
          anggota_id: anggota.anggota_id,
          token_hash: activationToken,
          expires_at: activationExpires,
          status: 'aktif'
        });

        const link = `${appUrl}/aktivasi/${activationToken}`;
        
        // We do not send automated WA here, we just create the account.
        // Bendahara will use the frontend "Kirim WA" button to generate a wa.me link.

        successCount++;
      } catch (err) {
        failedCount++;
        errors.push(`Baris ${index + 2}: ${err.message}`);
      }
    }

    res.status(200).json({
      message: `Import selesai. Berhasil: ${successCount}, Gagal: ${failedCount}`,
      errors
    });
  } catch (error) {
    console.error('Import anggota lama error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan saat memproses file Excel.' });
  }
};


// Nonaktifkan Akun Anggota (Bendahara/Ketua)
exports.nonaktifkanAnggota = async (req, res) => {
  try {
    const anggota = await Anggota.findByPk(req.params.id);
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    if (anggota.user_id) {
      const user = await User.findByPk(anggota.user_id);
      if (user) {
        await user.update({ is_active: false });
      }
    }

    await anggota.update({ status_keanggotaan: 'nonaktif' });

    res.json({ message: 'Akun anggota berhasil dinonaktifkan.' });
  } catch (error) {
    console.error('Nonaktifkan anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
