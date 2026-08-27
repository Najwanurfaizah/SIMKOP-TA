const { SystemSettings, User, Anggota, Role } = require('../models');
const bcrypt = require('bcryptjs');

// Get all pengaturan
exports.getPengaturan = async (req, res) => {
  try {
    const pengaturan = await SystemSettings.findAll({ order: [['setting_id', 'ASC']] });
    // Map to old format for frontend compatibility if needed
    const formatted = pengaturan.map(p => ({
      id: p.setting_id,
      kunci: p.setting_key,
      nilai: p.setting_value,
      deskripsi: p.description
    }));
    res.json({ pengaturan: formatted, raw_settings: pengaturan });
  } catch (error) {
    console.error('Get pengaturan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Update pengaturan
exports.updatePengaturan = async (req, res) => {
  try {
    const { settings } = req.body; // Array of { kunci, nilai } or { setting_key, setting_value }

    for (const setting of settings) {
      const key = setting.kunci || setting.setting_key;
      const val = setting.nilai || setting.setting_value;
      
      await SystemSettings.update(
        { setting_value: val },
        { where: { setting_key: key } }
      );
    }

    res.json({ message: 'Pengaturan berhasil diperbarui.' });
  } catch (error) {
    console.error('Update pengaturan error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Get akun ketua
exports.getAkunKetua = async (req, res) => {
  try {
    const roleKetua = await Role.findOne({ where: { nama_role: 'KETUA' } });
    if (!roleKetua) return res.json({ ketua: [] });

    const ketua = await User.findAll({
      where: { role_id: roleKetua.role_id },
      attributes: ['user_id', 'email', 'is_active', 'created_at'],
      include: [{ model: Anggota, as: 'anggota' }]
    });

    res.json({ ketua });
  } catch (error) {
    console.error('Get akun ketua error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Create akun ketua
exports.createAkunKetua = async (req, res) => {
  try {
    const { 
      email, password, 
      nip_nik, nama_lengkap, tempat_lahir, tanggal_lahir, pangkat_golongan, unit_kerja, alamat, no_telepon, no_hp 
    } = req.body;

    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: 'Email sudah digunakan.' });
    }

    const existingNik = await Anggota.findOne({ where: { nip_nik } });
    if (existingNik) {
      return res.status(400).json({ message: 'NIP/NIK sudah terdaftar.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const roleKetua = await Role.findOne({ where: { nama_role: 'KETUA' } });

    const ketua = await User.create({
      email,
      password: hashedPassword,
      role_id: roleKetua.role_id,
      is_active: true
    });

    await Anggota.create({
      user_id: ketua.user_id,
      nip_nik,
      nama_lengkap,
      tempat_lahir,
      tanggal_lahir: tanggal_lahir || null,
      pangkat_golongan,
      unit_kerja,
      alamat,
      no_hp: no_hp || no_telepon, // handle both keys
      status_kepegawaian: 'pns', // Assuming Ketua is pns
      status_keanggotaan: 'aktif'
    });

    res.status(201).json({
      message: 'Akun Ketua berhasil dibuat.',
      ketua: { id: ketua.user_id, email: ketua.email }
    });
  } catch (error) {
    console.error('Create akun ketua error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Update akun ketua
exports.updateAkunKetua = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, password, is_active } = req.body;

    const roleKetua = await Role.findOne({ where: { nama_role: 'KETUA' } });
    const ketua = await User.findOne({ where: { user_id: id, role_id: roleKetua.role_id } });
    
    if (!ketua) {
      return res.status(404).json({ message: 'Akun Ketua tidak ditemukan.' });
    }

    const updateData = {};
    if (email) updateData.email = email;
    if (password) updateData.password = await bcrypt.hash(password, 10);
    if (is_active !== undefined) updateData.is_active = is_active;

    await ketua.update(updateData);

    res.json({ message: 'Akun Ketua berhasil diperbarui.' });
  } catch (error) {
    console.error('Update akun ketua error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
