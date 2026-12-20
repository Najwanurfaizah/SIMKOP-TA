const express = require('express');
const router = express.Router();
const laporanController = require('../controllers/laporanController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/anggota', authenticate, authorize('bendahara', 'ketua'), laporanController.laporanAnggota);
router.get('/anggota-keluar', authenticate, authorize('bendahara', 'ketua'), laporanController.laporanAnggotaKeluar);
router.get('/simpanan', authenticate, authorize('bendahara', 'ketua'), laporanController.laporanSimpanan);
router.get('/pinjaman', authenticate, authorize('bendahara', 'ketua'), laporanController.laporanPinjaman);
router.get('/angsuran', authenticate, authorize('bendahara', 'ketua'), laporanController.laporanAngsuran);

module.exports = router;
