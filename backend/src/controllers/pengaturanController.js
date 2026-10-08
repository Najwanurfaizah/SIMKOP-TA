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
      attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at'],
      order: [['created_at', 'DESC']]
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
      email, password, nama_lengkap, no_hp, no_telepon 
    } = req.body;

    const normalizedEmail = String(email || '').trim().toLowerCase();
    const normalizedNama = String(nama_lengkap || '').trim();

    if (!normalizedEmail || !password || !normalizedNama) {
      return res.status(400).json({ message: 'Email, password, dan nama lengkap wajib diisi.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter.' });
    }

    const existing = await User.findOne({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(400).json({ message: 'Email sudah digunakan.' });
    }

    const roleKetua = await Role.findOne({ where: { nama_role: 'KETUA' } });
    if (!roleKetua) {
      return res.status(500).json({ message: 'Role KETUA tidak ditemukan di sistem.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const ketua = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
      nama_lengkap: normalizedNama,
      no_hp: no_hp || no_telepon || null,
      role_id: roleKetua.role_id,
      is_active: true
    });

    res.status(201).json({
      message: 'Akun Ketua berhasil dibuat.',
      ketua: { 
        id: ketua.user_id, 
        user_id: ketua.user_id, 
        email: ketua.email, 
        nama_lengkap: ketua.nama_lengkap,
        no_hp: ketua.no_hp,
        is_active: ketua.is_active,
        created_at: ketua.created_at
      }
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
    const { email, password, nama_lengkap, no_hp, no_telepon, is_active } = req.body;

    const roleKetua = await Role.findOne({ where: { nama_role: 'KETUA' } });
    if (!roleKetua) {
      return res.status(500).json({ message: 'Role KETUA tidak ditemukan di sistem.' });
    }

    const ketua = await User.findOne({ where: { user_id: id, role_id: roleKetua.role_id } });
    
    if (!ketua) {
      return res.status(404).json({ message: 'Akun Ketua tidak ditemukan.' });
    }

    const updateData = {};
    if (email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await User.findOne({ where: { email: normalizedEmail, user_id: { [require('sequelize').Op.ne]: id } } });
      if (existing) {
        return res.status(400).json({ message: 'Email sudah digunakan oleh akun lain.' });
      }
      updateData.email = normalizedEmail;
    }
    if (nama_lengkap) updateData.nama_lengkap = String(nama_lengkap).trim();
    if (no_hp !== undefined || no_telepon !== undefined) updateData.no_hp = no_hp || no_telepon;
    if (password !== undefined && password !== null && String(password).trim() !== '') {
      if (String(password).length < 6) {
        return res.status(400).json({ message: 'Password minimal 6 karakter.' });
      }
      updateData.password = await bcrypt.hash(password, 10);
    }
    if (is_active !== undefined) updateData.is_active = is_active;

    await ketua.update(updateData);

    res.json({
      message: 'Akun Ketua berhasil diperbarui.',
      ketua: {
        id: ketua.user_id,
        user_id: ketua.user_id,
        email: ketua.email,
        nama_lengkap: ketua.nama_lengkap,
        no_hp: ketua.no_hp,
        is_active: ketua.is_active,
        created_at: ketua.created_at
      }
    });
  } catch (error) {
    console.error('Update akun ketua error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};
