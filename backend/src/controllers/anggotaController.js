const { User, Anggota, AktivasiAkun, Role } = require('../models');
const { sendNotificationEmail } = require('../services/emailService');
const { Op } = require('sequelize');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const migrasiService = require('../services/migrasiService');
const excelTemplate = require('../utils/excelTemplate');

// Get profil sendiri (Anggota atau Admin/Pengurus)
exports.getProfil = async (req, res) => {
  try {
    const userId = req.user.user_id || req.user.id;
    const user = await User.findByPk(userId, { 
      attributes: ['user_id', 'email', 'role_id', 'nama_lengkap', 'no_hp', 'foto_profil'],
      include: [{ association: 'userRole', attributes: ['nama_role'] }]
    });

    if (!user) {
      return res.status(404).json({ message: 'User tidak ditemukan.' });
    }

    const anggota = await Anggota.findOne({
      where: { user_id: userId },
      include: [{ model: User, as: 'user', attributes: ['email', 'nama_lengkap', 'no_hp', 'foto_profil'] }]
    });

    if (!anggota && user.role_id === 1) { // 1 for Anggota
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    res.json({ 
      anggota: anggota || { 
        user: { 
          email: user.email, 
          nama_lengkap: user.nama_lengkap, 
          no_hp: user.no_hp, 
          foto_profil: user.foto_profil 
        }, 
        role_id: user.role_id, 
        nama_lengkap: user.nama_lengkap || (user.role_id === 2 ? 'Bendahara Koperasi' : (user.role_id === 3 ? 'Ketua Koperasi' : 'Administrator SIMKOP')),
        no_hp: user.no_hp
      } 
    });
  } catch (error) {
    console.error('Get profil error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Edit profil sendiri (Anggota atau Admin/Pengurus)
exports.editProfil = async (req, res) => {
  try {
    const { 
      nama_lengkap, tempat_lahir, tanggal_lahir, jenis_kelamin, 
      alamat, no_hp, no_telepon, jabatan, unit_kerja, pangkat_golongan,
      password
    } = req.body;
    
    const userId = req.user.user_id || req.user.id;
    const user = await User.findByPk(userId);
    const anggota = await Anggota.findOne({ where: { user_id: userId } });

    if (!anggota && user.role_id === 1) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const userUpdate = {};
    if (nama_lengkap !== undefined) userUpdate.nama_lengkap = nama_lengkap;
    if (no_hp !== undefined || no_telepon !== undefined) userUpdate.no_hp = no_hp || no_telepon;
    if (req.file) userUpdate.foto_profil = req.file.filename;
    if (password && password.trim() !== '') {
      userUpdate.password = await bcrypt.hash(password, 10);
    }
    if (Object.keys(userUpdate).length > 0) {
      await user.update(userUpdate);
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

      await anggota.update(updateData);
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

    const { count, rows } = await Anggota.findAndCountAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['email', 'is_active', 'role_id'], required: false }],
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
        { model: User, as: 'user', attributes: ['email', 'is_active', 'last_login'] },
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

    res.json({ 
      anggota, 
      aktivasi,
      is_activated: !!anggota.user_id
    });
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

    const { nama_lengkap, tempat_lahir, tanggal_lahir, jenis_kelamin, alamat, no_hp, no_telepon, jabatan, unit_kerja, status_kepegawaian, pangkat_golongan } = req.body;

    await anggota.update({
      nama_lengkap: nama_lengkap || anggota.nama_lengkap,
      tempat_lahir: tempat_lahir || anggota.tempat_lahir,
      tanggal_lahir: tanggal_lahir || anggota.tanggal_lahir,
      jenis_kelamin: jenis_kelamin || anggota.jenis_kelamin,
      alamat: alamat || anggota.alamat,
      no_hp: no_hp || no_telepon || anggota.no_hp,
      jabatan: jabatan || anggota.jabatan,
      unit_kerja: unit_kerja || anggota.unit_kerja,
      pangkat_golongan: pangkat_golongan || anggota.pangkat_golongan,
      status_kepegawaian: status_kepegawaian || anggota.status_kepegawaian
    });

    res.json({ message: 'Data anggota berhasil diperbarui.', anggota });
  } catch (error) {
    console.error('Edit anggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Tambah Anggota Lama (Bendahara) — Manual, satu per satu
// PENTING: no_anggota dan tanggal_bergabung WAJIB dari data historis.
// TIDAK generate no_anggota. TIDAK default tanggal_bergabung = new Date().
exports.tambahAnggotaLama = async (req, res) => {
  try {
    const anggota = await migrasiService.tambahAnggotaLama(req.body);
    res.status(201).json({ 
      message: 'Anggota lama berhasil ditambahkan.',
      anggota
    });
  } catch (error) {
    console.error('Tambah anggota lama error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('CONFLICT:')) {
      return res.status(409).json({ message: error.message.replace('CONFLICT: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server saat menambahkan anggota lama.' });
  }
};

// Download Template Excel Migrasi (Anggota, Simpanan, Pinjaman)
exports.downloadTemplateExcel = async (req, res) => {
  try {
    const { type } = req.params;
    let buffer;
    let filename;

    if (type === 'anggota') {
      buffer = excelTemplate.generateTemplateAnggota();
      filename = '01_data_anggota_TEMPLATE.xlsx';
    } else if (type === 'simpanan') {
      buffer = excelTemplate.generateTemplateSimpanan();
      filename = '02_histori_simpanan_TEMPLATE.xlsx';
    } else if (type === 'pinjaman') {
      buffer = excelTemplate.generateTemplatePinjaman();
      filename = '03_histori_pinjaman_TEMPLATE.xlsx';
    } else {
      return res.status(400).json({ message: 'Tipe template tidak valid. Pilihan: anggota, simpanan, pinjaman.' });
    }

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(buffer);
  } catch (error) {
    console.error('Download template error:', error);
    res.status(500).json({ message: 'Gagal membuat file template Excel.', error: error.message });
  }
};

// Validasi Import Excel — Step 1: Parse & validasi 3 file Excel (tanpa commit ke DB)
exports.validateImportExcel = async (req, res) => {
  try {
    if (!req.files || (!req.files.anggota && !req.files.simpanan && !req.files.pinjaman)) {
      return res.status(400).json({ message: 'Minimal satu file Excel harus diupload.' });
    }

    const result = await migrasiService.validateImport(req.files);

    return res.status(200).json({
      errors:   result.errors,
      warnings: result.warnings,
      summary:  result.summary,
      preview:  result.preview,
      // Kembalikan validData agar Bendahara bisa confirm tanpa upload ulang
      // (di-store sementara di response, frontend kirim kembali saat confirm)
      validData: result.errors.length === 0 ? result.validData : null,
      canConfirm: result.errors.length === 0
    });
  } catch (error) {
    console.error('Validate import error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan saat memvalidasi file Excel.', error: error.message });
  }
};

// Konfirmasi Import Excel — Step 2: Upload ulang 3 file, parse ulang, validasi ulang di server, lalu simpan ke DB dengan transaction
exports.confirmImportExcel = async (req, res) => {
  try {
    if (!req.files || (!req.files.anggota && !req.files.simpanan && !req.files.pinjaman)) {
      return res.status(400).json({ message: 'File Excel (01_data_anggota, 02_histori_simpanan, 03_histori_pinjaman) wajib diupload saat konfirmasi.' });
    }

    const result = await migrasiService.confirmImport(req.files);

    return res.status(200).json({
      message: 'Import berhasil diselesaikan.',
      imported: result.imported
    });
  } catch (error) {
    console.error('Confirm import error:', error);
    if (error.message.startsWith('VALIDATION_FAILED:')) {
      return res.status(400).json({ message: 'Data tidak lolos validasi saat konfirmasi.', error: error.message });
    }
    res.status(500).json({ message: 'Terjadi kesalahan saat menyimpan data. Import dibatalkan (rollback).', error: error.message });
  }
};

// =========================================================================
// HISTORI MANUAL — Tambah histori setelah anggota lama dibuat
// =========================================================================

// Tambah Histori Simpanan (Bendahara)
exports.tambahSimpananHistoris = async (req, res) => {
  try {
    const anggotaId = req.params.id;
    const result = await migrasiService.tambahSimpananHistoris(anggotaId, req.body);
    res.status(201).json({
      message: 'Histori simpanan berhasil ditambahkan.',
      simpanan: result.simpanan,
      warnings: result.warnings
    });
  } catch (error) {
    console.error('Tambah simpanan historis error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('CONFLICT:')) {
      return res.status(409).json({ message: error.message.replace('CONFLICT: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Tambah Histori Pinjaman (Bendahara)
exports.tambahPinjamanHistoris = async (req, res) => {
  try {
    const anggotaId = req.params.id;
    const result = await migrasiService.tambahPinjamanHistoris(anggotaId, req.body);
    res.status(201).json({
      message: 'Histori pinjaman berhasil ditambahkan.',
      pinjaman: result.pinjaman,
      warnings: result.warnings
    });
  } catch (error) {
    console.error('Tambah pinjaman historis error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('CONFLICT:')) {
      return res.status(409).json({ message: error.message.replace('CONFLICT: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Tambah Histori Angsuran (Bendahara)
exports.tambahAngsuranHistoris = async (req, res) => {
  try {
    const anggotaId  = req.params.id;
    const pinjamanId = req.params.pinjamanId || req.body.pinjaman_id;
    if (!pinjamanId) {
      return res.status(400).json({ message: 'pinjaman_id wajib disertakan.' });
    }
    const result = await migrasiService.tambahAngsuranHistoris(anggotaId, pinjamanId, req.body);
    res.status(201).json({
      message: 'Histori angsuran berhasil ditambahkan.',
      angsuran: result.angsuran,
      warnings: result.warnings
    });
  } catch (error) {
    console.error('Tambah angsuran historis error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('CONFLICT:')) {
      return res.status(409).json({ message: error.message.replace('CONFLICT: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Tambah Histori Pencairan (Bendahara)
exports.tambahPencairanHistoris = async (req, res) => {
  try {
    const anggotaId  = req.params.id;
    const pinjamanId = req.params.pinjamanId || req.body.pinjaman_id;
    if (!pinjamanId) {
      return res.status(400).json({ message: 'pinjaman_id wajib disertakan.' });
    }
    const result = await migrasiService.tambahPencairanHistoris(anggotaId, pinjamanId, req.body);
    res.status(201).json({
      message: 'Histori pencairan berhasil ditambahkan.',
      pencairan: result.pencairan,
      warnings: result.warnings
    });
  } catch (error) {
    console.error('Tambah pencairan historis error:', error);
    if (error.message.startsWith('VALIDATION_ERROR:')) {
      return res.status(400).json({ message: error.message.replace('VALIDATION_ERROR: ', '') });
    }
    if (error.message.startsWith('NOT_FOUND:')) {
      return res.status(404).json({ message: error.message.replace('NOT_FOUND: ', '') });
    }
    if (error.message.startsWith('CONFLICT:')) {
      return res.status(409).json({ message: error.message.replace('CONFLICT: ', '') });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Regenerate Token Aktivasi (Bendahara)
exports.regenerateAktivasiToken = async (req, res) => {
  try {
    const anggota = await Anggota.findByPk(req.params.id);
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    // Invalidate old active tokens
    await AktivasiAkun.update(
      { status: 'kadaluarsa' },
      { where: { anggota_id: anggota.anggota_id, status: 'aktif' } }
    );

    const activationToken = crypto.randomBytes(32).toString('hex');
    const activationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const newAktivasi = await AktivasiAkun.create({
      anggota_id: anggota.anggota_id,
      token_hash: activationToken,
      expires_at: activationExpires,
      status: 'aktif'
    });

    res.json({
      message: 'Token aktivasi baru berhasil dibuat.',
      token: activationToken,
      expires_at: activationExpires,
      aktivasi: newAktivasi
    });
  } catch (error) {
    console.error('Regenerate aktivasi token error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat membuat token aktivasi baru.' });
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
