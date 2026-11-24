const express = require('express');
const router = express.Router();
const bukuAnggotaController = require('../controllers/bukuAnggotaController');
const { authenticate, authorize } = require('../middleware/auth');

// Endpoint buku anggota milik sendiri (Anggota) atau dengan ?anggota_id (Bendahara/Ketua/Admin)
router.get(
  '/',
  authenticate,
  authorize('anggota', 'bendahara', 'ketua', 'admin'),
  bukuAnggotaController.getBukuAnggotaSaya
);

// Endpoint buku anggota spesifik berdasarkan ID (dengan validasi backend kepemilikan data)
router.get(
  '/:id',
  authenticate,
  authorize('anggota', 'bendahara', 'ketua', 'admin'),
  bukuAnggotaController.getBukuAnggotaById
);

module.exports = router;
