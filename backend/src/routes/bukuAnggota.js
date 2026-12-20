const express = require('express');
const router = express.Router();
const anggotaController = require('../controllers/anggotaController');
const { authenticate, authorize } = require('../middleware/auth');

// Endpoint buku anggota milik sendiri (Anggota) atau dengan ?anggota_id (Bendahara/Ketua/Admin)
router.get(
  '/',
  authenticate,
  authorize('anggota', 'bendahara', 'ketua', 'admin'),
  anggotaController.getBukuAnggotaSaya
);

// Endpoint buku anggota spesifik berdasarkan ID (dengan validasi backend kepemilikan data)
router.get(
  '/:id',
  authenticate,
  authorize('anggota', 'bendahara', 'ketua', 'admin'),
  anggotaController.getBukuAnggotaById
);

module.exports = router;
