const express = require('express');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User, Anggota, Pendaftaran, Dokumen, Pencairan, Pinjaman, PengunduranDiri } = require('../models');

const router = express.Router();

const UPLOAD_DIRS = [
  path.resolve(__dirname, '../uploads'),
  path.resolve(__dirname, '../../uploads')
];

/**
 * Autentikasi via header Authorization: Bearer <token> atau query ?token=<token>
 * (untuk mendukung <img> dan <a> dari browser secara aman).
 */
const authenticateUpload = async (req, res, next) => {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query && typeof req.query.token === 'string' && req.query.token.trim()) {
      token = req.query.token.trim();
    }

    if (!token) {
      return res.status(401).json({ message: 'Akses file ditolak. Autentikasi diperlukan.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(decoded.user_id, {
      include: [
        { association: 'userRole' },
        { association: 'anggota', attributes: ['anggota_id', 'status_keanggotaan'] }
      ]
    });

    if (!user) {
      return res.status(401).json({ message: 'Akses file ditolak. Akun tidak valid.' });
    }

    const roleName = user.userRole?.nama_role?.toLowerCase();
    const statusAnggota = user.anggota?.status_keanggotaan;
    const isCalonOnboarding =
      roleName === 'anggota' &&
      ['menunggu_pembayaran', 'menunggu_verifikasi'].includes(statusAnggota);

    if (!user.is_active && !isCalonOnboarding) {
      return res.status(403).json({ message: 'Akses file ditolak. Akun tidak aktif.' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Akses file ditolak. Token tidak valid atau kedaluwarsa.' });
  }
};

/**
 * Verifikasi otorisasi kepemilikan file untuk role 'anggota'.
 * Pengurus (bendahara, ketua, admin) diizinkan mengakses file untuk keperluan verifikasi/administrasi.
 */
const authorizeFileAccess = async (user, category, filename) => {
  const role = user.role;
  if (['bendahara', 'ketua', 'admin'].includes(role)) {
    return true;
  }

  if (role !== 'anggota') {
    return false;
  }

  const userId = user.user_id;
  const anggotaId = user.anggota?.anggota_id;

  // Foto profil milik sendiri
  if (category === 'foto' || category === 'root') {
    if (user.foto_profil && (user.foto_profil === filename || path.basename(user.foto_profil) === filename)) {
      return true;
    }
    return false;
  }

  // Dokumen pendaftaran (KTP, SK Kerja, Pendukung, Pas Foto) milik sendiri
  if (category === 'dokumen') {
    const pendaftaran = await Pendaftaran.findOne({
      where: { user_id: userId },
      include: [{
        model: Dokumen,
        as: 'dokumen',
        where: {
          [Op.or]: [
            { foto_ktp: filename },
            { pas_foto: filename },
            { dokumen_sk_kerja: filename },
            { dokumen_pendukung: filename }
          ]
        }
      }]
    });
    return Boolean(pendaftaran);
  }

  // Bukti pencairan pinjaman milik sendiri
  if (category === 'pencairan' && anggotaId) {
    const pencairan = await Pencairan.findOne({
      where: {
        [Op.or]: [
          { bukti_pencairan: filename },
          { bukti_pencairan: `/uploads/pencairan/${filename}` }
        ]
      },
      include: [{
        model: Pinjaman,
        as: 'pinjaman',
        where: { anggota_id: anggotaId }
      }]
    });
    return Boolean(pencairan);
  }

  // Bukti transfer pengunduran diri milik sendiri
  if (category === 'lainnya' && anggotaId) {
    const pengunduran = await PengunduranDiri.findOne({
      where: {
        anggota_id: anggotaId,
        bukti_transfer: filename
      }
    });
    return Boolean(pengunduran);
  }

  return false;
};

const serveProtectedFile = async (req, res, category, rawFilename) => {
  try {
    // Proteksi Path Traversal
    const safeFilename = path.basename(rawFilename || '');
    if (!safeFilename || safeFilename !== rawFilename || safeFilename.includes('..')) {
      return res.status(400).json({ message: 'Nama file tidak valid.' });
    }

    const allowedCategories = ['dokumen', 'foto', 'pencairan', 'lainnya', 'root'];
    if (!allowedCategories.includes(category)) {
      return res.status(400).json({ message: 'Kategori file tidak valid.' });
    }

    const isAuthorized = await authorizeFileAccess(req.user, category, safeFilename);
    if (!isAuthorized) {
      return res.status(403).json({ message: 'Anda tidak memiliki izin untuk mengakses dokumen ini.' });
    }

    // Cari file pada direktori uploads yang valid
    let targetPath = null;
    for (const baseDir of UPLOAD_DIRS) {
      const candidate = category === 'root'
        ? path.resolve(baseDir, safeFilename)
        : path.resolve(baseDir, category, safeFilename);

      if (!candidate.startsWith(baseDir)) {
        continue;
      }
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        targetPath = candidate;
        break;
      }
      // Fallback untuk foto profil yang mungkin tersimpan di /uploads/foto/ namun direferensikan di root
      if (category === 'root') {
        const fotoCandidate = path.resolve(baseDir, 'foto', safeFilename);
        if (fotoCandidate.startsWith(baseDir) && fs.existsSync(fotoCandidate) && fs.statSync(fotoCandidate).isFile()) {
          targetPath = fotoCandidate;
          break;
        }
      }
    }

    if (!targetPath) {
      return res.status(404).json({ message: 'File tidak ditemukan.' });
    }

    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(targetPath);
  } catch (error) {
    console.error('Serve protected upload error:', error);
    return res.status(500).json({ message: 'Gagal mengakses file.' });
  }
};

router.get('/:category/:filename', authenticateUpload, (req, res) => {
  return serveProtectedFile(req, res, req.params.category, req.params.filename);
});

router.get('/:filename', authenticateUpload, (req, res) => {
  return serveProtectedFile(req, res, 'root', req.params.filename);
});

module.exports = router;
