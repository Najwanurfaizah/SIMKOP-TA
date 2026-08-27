const express = require('express');
const router = express.Router();
const laporanController = require('../controllers/laporanController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/anggota', authenticate, authorize('bendahara'), laporanController.laporanAnggota);
router.get('/simpanan', authenticate, authorize('bendahara'), laporanController.laporanSimpanan);
router.get('/pinjaman', authenticate, authorize('bendahara'), laporanController.laporanPinjaman);
router.get('/angsuran', authenticate, authorize('bendahara'), laporanController.laporanAngsuran);

module.exports = router;
