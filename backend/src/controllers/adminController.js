const { User, Anggota, AktivasiAkun, Role } = require('../models');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { Op } = require('sequelize');

// Helper to get role ID by role name
const getRoleId = async (roleName) => {
  const role = await Role.findOne({ where: { nama_role: roleName.toUpperCase() } });
  return role ? role.role_id : null;
};

// ==========================================
// 1. STATISTIK ADMIN DASHBOARD
// ==========================================
exports.getStats = async (req, res) => {
  try {
    const roleBendaharaId = await getRoleId('BENDAHARA');
    const roleKetuaId = await getRoleId('KETUA');
    const roleAdminId = await getRoleId('ADMIN');

    const totalAnggota = await Anggota.count();
    const totalAnggotaAktif = await Anggota.count({ where: { status_keanggotaan: 'aktif' } });
    const totalAnggotaNonaktif = await Anggota.count({ where: { status_keanggotaan: 'nonaktif' } });

    // Anggota belum aktivasi (punya token aktivasi aktif atau user_id null)
    const totalAnggotaBelumAktivasi = await Anggota.count({
      where: {
        [Op.or]: [
          { user_id: null },
          { user_id: { [Op.in]: require('sequelize').literal('(SELECT user_id FROM users WHERE is_active = false)') } }
        ],
        status_keanggotaan: { [Op.ne]: 'nonaktif' }
      }
    });

    const totalBendahara = roleBendaharaId ? await User.count({ where: { role_id: roleBendaharaId } }) : 0;
    const totalBendaharaAktif = roleBendaharaId ? await User.count({ where: { role_id: roleBendaharaId, is_active: true } }) : 0;

    const totalKetua = roleKetuaId ? await User.count({ where: { role_id: roleKetuaId } }) : 0;
    const totalKetuaAktif = roleKetuaId ? await User.count({ where: { role_id: roleKetuaId, is_active: true } }) : 0;

    const totalAdmin = roleAdminId ? await User.count({ where: { role_id: roleAdminId } }) : 0;
    const totalSemuaAkun = await User.count();

    const akunTerbaru = await User.findAll({
      attributes: ['user_id', 'email', 'nama_lengkap', 'role_id', 'is_active', 'created_at'],
      include: [{ association: 'userRole', attributes: ['nama_role'] }],
      order: [['created_at', 'DESC']],
      limit: 7
    });

    res.json({
      totalSemuaAkun,
      anggota: {
        total: totalAnggota,
        aktif: totalAnggotaAktif,
        nonaktif: totalAnggotaNonaktif,
        belumAktivasi: totalAnggotaBelumAktivasi
      },
      bendahara: {
        total: totalBendahara,
        aktif: totalBendaharaAktif,
        nonaktif: totalBendahara - totalBendaharaAktif
      },
      ketua: {
        total: totalKetua,
        aktif: totalKetuaAktif,
        nonaktif: totalKetua - totalKetuaAktif
      },
      totalAdmin,
      akunTerbaru
    });
  } catch (error) {
    console.error('Admin getStats error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat memuat statistik admin.' });
  }
};

// ==========================================
// 2. KELOLA AKUN ANGGOTA
// ==========================================
exports.getDaftarAnggota = async (req, res) => {
  try {
    const { search, status } = req.query;

    const whereAnggota = {};
    if (search) {
      const q = `%${search.trim()}%`;
      whereAnggota[Op.or] = [
        { nama_lengkap: { [Op.like]: q } },
        { nip_nik: { [Op.like]: q } },
        { no_anggota: { [Op.like]: q } }
      ];
    }

    const listAnggota = await Anggota.findAll({
      where: whereAnggota,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at']
        },
        {
          model: AktivasiAkun,
          as: 'aktivasi_akun',
          where: { status: 'aktif' },
          required: false,
          limit: 1,
          order: [['created_at', 'DESC']]
        }
      ],
      order: [['created_at', 'DESC']]
    });

    // Format and filter by status if requested
    let results = listAnggota.map(a => {
      const hasUser = !!a.user;
      const userActive = a.user ? a.user.is_active : false;
      const isAnggotaAktif = a.status_keanggotaan === 'aktif';
      const latestAktivasi = a.aktivasi_akun && a.aktivasi_akun.length > 0 ? a.aktivasi_akun[0] : null;

      let accountStatus = 'belum_aktivasi';
      if (!isAnggotaAktif || (hasUser && !userActive)) {
        accountStatus = 'nonaktif';
      } else if (hasUser && userActive) {
        accountStatus = 'aktif';
      }

      return {
        anggota_id: a.anggota_id,
        id: a.anggota_id,
        user_id: a.user_id,
        no_anggota: a.no_anggota,
        nip_nik: a.nip_nik,
        nama_lengkap: a.nama_lengkap,
        email: a.user?.email || null,
        no_hp: a.no_hp || a.user?.no_hp || null,
        unit_kerja: a.unit_kerja,
        jabatan: a.jabatan,
        pangkat_golongan: a.pangkat_golongan,
        status_keanggotaan: a.status_keanggotaan,
        is_user_active: userActive,
        account_status: accountStatus,
        aktivasi_token: latestAktivasi ? latestAktivasi.token_hash : null,
        aktivasi_expires_at: latestAktivasi ? latestAktivasi.expires_at : null,
        created_at: a.created_at
      };
    });

    if (status && status !== 'all') {
      results = results.filter(r => r.account_status === status);
    }

    res.json({ anggota: results });
  } catch (error) {
    console.error('Admin getDaftarAnggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat memuat data akun anggota.' });
  }
};

exports.getDetailAnggota = async (req, res) => {
  try {
    const { id } = req.params;
    const anggota = await Anggota.findByPk(id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at', 'last_login']
        },
        {
          model: AktivasiAkun,
          as: 'aktivasi_akun',
          order: [['created_at', 'DESC']],
          limit: 3
        }
      ]
    });

    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const latestAktivasi = anggota.aktivasi_akun && anggota.aktivasi_akun.length > 0 ? anggota.aktivasi_akun[0] : null;

    res.json({
      anggota: {
        ...anggota.toJSON(),
        latest_aktivasi: latestAktivasi
      }
    });
  } catch (error) {
    console.error('Admin getDetailAnggota error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

exports.regenerateAktivasiAnggota = async (req, res) => {
  try {
    const { id } = req.params;
    const anggota = await Anggota.findByPk(id);
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    // Invalidate old active tokens
    await AktivasiAkun.update(
      { status: 'kadaluarsa' },
      { where: { anggota_id: anggota.anggota_id, status: 'aktif' } }
    );

    const activationToken = crypto.randomBytes(32).toString('hex');
    const activationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const newAktivasi = await AktivasiAkun.create({
      anggota_id: anggota.anggota_id,
      token_hash: activationToken,
      expires_at: activationExpires,
      status: 'aktif'
    });

    res.json({
      message: 'Token aktivasi akun berhasil dibuat.',
      token: activationToken,
      expires_at: activationExpires,
      aktivasi: newAktivasi
    });
  } catch (error) {
    console.error('Admin regenerateAktivasiAnggota error:', error);
    res.status(500).json({ message: 'Gagal membuat token aktivasi akun.' });
  }
};

exports.toggleStatusAnggota = async (req, res) => {
  try {
    const { id } = req.params;
    const anggota = await Anggota.findByPk(id, { include: [{ model: User, as: 'user' }] });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    const shouldActivate = req.body.is_active !== undefined 
      ? !!req.body.is_active 
      : anggota.status_keanggotaan !== 'aktif';

    if (shouldActivate) {
      if (anggota.user) {
        await anggota.user.update({ is_active: true });
      }
      await anggota.update({ status_keanggotaan: 'aktif' });
      res.json({ message: 'Akun anggota berhasil diaktifkan kembali.', is_active: true, status_keanggotaan: 'aktif' });
    } else {
      if (anggota.user) {
        await anggota.user.update({ is_active: false });
      }
      await anggota.update({ status_keanggotaan: 'nonaktif' });
      res.json({ message: 'Akun anggota berhasil dinonaktifkan.', is_active: false, status_keanggotaan: 'nonaktif' });
    }
  } catch (error) {
    console.error('Admin toggleStatusAnggota error:', error);
    res.status(500).json({ message: 'Gagal mengubah status akun anggota.' });
  }
};

exports.resetPasswordAnggota = async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter.' });
    }

    const anggota = await Anggota.findByPk(id, { include: [{ model: User, as: 'user' }] });
    if (!anggota) {
      return res.status(404).json({ message: 'Data anggota tidak ditemukan.' });
    }

    if (!anggota.user) {
      return res.status(400).json({ message: 'Anggota belum memiliki akun login. Buat tautan aktivasi terlebih dahulu.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await anggota.user.update({ password: hashedPassword });

    res.json({ message: `Password akun anggota (${anggota.nama_lengkap}) berhasil diperbarui.` });
  } catch (error) {
    console.error('Admin resetPasswordAnggota error:', error);
    res.status(500).json({ message: 'Gagal mereset password akun anggota.' });
  }
};

// ==========================================
// 3. KELOLA AKUN BENDAHARA
// ==========================================
exports.getDaftarBendahara = async (req, res) => {
  try {
    const roleId = await getRoleId('BENDAHARA');
    if (!roleId) return res.json({ bendahara: [] });

    const list = await User.findAll({
      where: { role_id: roleId },
      attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at', 'last_login'],
      order: [['created_at', 'DESC']]
    });

    res.json({ bendahara: list });
  } catch (error) {
    console.error('Admin getDaftarBendahara error:', error);
    res.status(500).json({ message: 'Gagal memuat daftar akun bendahara.' });
  }
};

exports.createAkunBendahara = async (req, res) => {
  try {
    const { email, password, nama_lengkap, no_hp, no_telepon } = req.body;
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
      return res.status(400).json({ message: 'Email sudah terdaftar di sistem.' });
    }

    const roleId = await getRoleId('BENDAHARA');
    if (!roleId) {
      return res.status(500).json({ message: 'Role BENDAHARA belum tersedia di database.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const bendahara = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
      nama_lengkap: normalizedNama,
      no_hp: no_hp || no_telepon || null,
      role_id: roleId,
      is_active: true,
      email_verified_at: new Date()
    });

    res.status(201).json({
      message: 'Akun Bendahara berhasil dibuat.',
      bendahara: {
        user_id: bendahara.user_id,
        email: bendahara.email,
        nama_lengkap: bendahara.nama_lengkap,
        no_hp: bendahara.no_hp,
        is_active: bendahara.is_active,
        created_at: bendahara.created_at
      }
    });
  } catch (error) {
    console.error('Admin createAkunBendahara error:', error);
    res.status(500).json({ message: 'Gagal membuat akun bendahara.' });
  }
};

exports.updateAkunBendahara = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, nama_lengkap, no_hp, is_active } = req.body;

    const roleId = await getRoleId('BENDAHARA');
    const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
    if (!user) {
      return res.status(404).json({ message: 'Akun Bendahara tidak ditemukan.' });
    }

    const updateData = {};
    if (email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await User.findOne({ where: { email: normalizedEmail, user_id: { [Op.ne]: id } } });
      if (existing) {
        return res.status(400).json({ message: 'Email sudah digunakan oleh akun lain.' });
      }
      updateData.email = normalizedEmail;
    }
    if (nama_lengkap) updateData.nama_lengkap = String(nama_lengkap).trim();
    if (no_hp !== undefined) updateData.no_hp = no_hp;
    if (is_active !== undefined) updateData.is_active = is_active;

    await user.update(updateData);
    res.json({ message: 'Data akun Bendahara berhasil diperbarui.', bendahara: user });
  } catch (error) {
    console.error('Admin updateAkunBendahara error:', error);
    res.status(500).json({ message: 'Gagal memperbarui akun bendahara.' });
  }
};

exports.resetPasswordBendahara = async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter.' });
    }

    const roleId = await getRoleId('BENDAHARA');
    const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
    if (!user) {
      return res.status(404).json({ message: 'Akun Bendahara tidak ditemukan.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await user.update({ password: hashedPassword });
    res.json({ message: `Password akun Bendahara (${user.nama_lengkap}) berhasil diperbarui.` });
  } catch (error) {
    console.error('Admin resetPasswordBendahara error:', error);
    res.status(500).json({ message: 'Gagal mereset password bendahara.' });
  }
};

exports.toggleStatusBendahara = async (req, res) => {
  try {
    const { id } = req.params;
    const roleId = await getRoleId('BENDAHARA');
    const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
    if (!user) {
      return res.status(404).json({ message: 'Akun Bendahara tidak ditemukan.' });
    }

    const newStatus = req.body.is_active !== undefined ? !!req.body.is_active : !user.is_active;
    await user.update({ is_active: newStatus });

    res.json({
      message: `Akun Bendahara berhasil ${newStatus ? 'diaktifkan' : 'dinonaktifkan'}.`,
      is_active: newStatus
    });
  } catch (error) {
    console.error('Admin toggleStatusBendahara error:', error);
    res.status(500).json({ message: 'Gagal mengubah status akun bendahara.' });
  }
};

// ==========================================
// 4. KELOLA AKUN KETUA
// ==========================================
exports.getDaftarKetua = async (req, res) => {
  try {
    const roleId = await getRoleId('KETUA');
    if (!roleId) return res.json({ ketua: [] });

    const list = await User.findAll({
      where: { role_id: roleId },
      attributes: ['user_id', 'email', 'nama_lengkap', 'no_hp', 'is_active', 'created_at', 'last_login'],
      order: [['created_at', 'DESC']]
    });

    res.json({ ketua: list });
  } catch (error) {
    console.error('Admin getDaftarKetua error:', error);
    res.status(500).json({ message: 'Gagal memuat daftar akun ketua.' });
  }
};

exports.createAkunKetua = async (req, res) => {
  try {
    const { email, password, nama_lengkap, no_hp, no_telepon } = req.body;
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
      return res.status(400).json({ message: 'Email sudah terdaftar di sistem.' });
    }

    const roleId = await getRoleId('KETUA');
    if (!roleId) {
      return res.status(500).json({ message: 'Role KETUA belum tersedia di database.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const ketua = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
      nama_lengkap: normalizedNama,
      no_hp: no_hp || no_telepon || null,
      role_id: roleId,
      is_active: true,
      email_verified_at: new Date()
    });

    res.status(201).json({
      message: 'Akun Ketua berhasil dibuat.',
      ketua: {
        user_id: ketua.user_id,
        email: ketua.email,
        nama_lengkap: ketua.nama_lengkap,
        no_hp: ketua.no_hp,
        is_active: ketua.is_active,
        created_at: ketua.created_at
      }
    });
  } catch (error) {
    console.error('Admin createAkunKetua error:', error);
    res.status(500).json({ message: 'Gagal membuat akun ketua.' });
  }
};

exports.updateAkunKetua = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, nama_lengkap, no_hp, is_active } = req.body;

    const roleId = await getRoleId('KETUA');
    const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
    if (!user) {
      return res.status(404).json({ message: 'Akun Ketua tidak ditemukan.' });
    }

    const updateData = {};
    if (email) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await User.findOne({ where: { email: normalizedEmail, user_id: { [Op.ne]: id } } });
      if (existing) {
        return res.status(400).json({ message: 'Email sudah digunakan oleh akun lain.' });
      }
      updateData.email = normalizedEmail;
    }
    if (nama_lengkap) updateData.nama_lengkap = String(nama_lengkap).trim();
    if (no_hp !== undefined) updateData.no_hp = no_hp;
    if (is_active !== undefined) updateData.is_active = is_active;

    await user.update(updateData);
    res.json({ message: 'Data akun Ketua berhasil diperbarui.', ketua: user });
  } catch (error) {
    console.error('Admin updateAkunKetua error:', error);
    res.status(500).json({ message: 'Gagal memperbarui akun ketua.' });
  }
};

exports.resetPasswordKetua = async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter.' });
    }

    const roleId = await getRoleId('KETUA');
    const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
    if (!user) {
      return res.status(404).json({ message: 'Akun Ketua tidak ditemukan.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await user.update({ password: hashedPassword });
    res.json({ message: `Password akun Ketua (${user.nama_lengkap}) berhasil diperbarui.` });
  } catch (error) {
    console.error('Admin resetPasswordKetua error:', error);
    res.status(500).json({ message: 'Gagal mereset password ketua.' });
  }
};

exports.toggleStatusKetua = async (req, res) => {
  try {
    const { id } = req.params;
    const roleId = await getRoleId('KETUA');
    const user = await User.findOne({ where: { user_id: id, role_id: roleId } });
    if (!user) {
      return res.status(404).json({ message: 'Akun Ketua tidak ditemukan.' });
    }

    const newStatus = req.body.is_active !== undefined ? !!req.body.is_active : !user.is_active;
    await user.update({ is_active: newStatus });

    res.json({
      message: `Akun Ketua berhasil ${newStatus ? 'diaktifkan' : 'dinonaktifkan'}.`,
      is_active: newStatus
    });
  } catch (error) {
    console.error('Admin toggleStatusKetua error:', error);
    res.status(500).json({ message: 'Gagal mengubah status akun ketua.' });
  }
};
