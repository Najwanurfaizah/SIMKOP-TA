const express = require('express');
const router = express.Router();
const simpananController = require('../controllers/simpananController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, authorize('anggota'), simpananController.getSimpanan);
router.post('/bayar-wajib', authenticate, authorize('anggota'), simpananController.bayarSimpananWajib);
router.post('/bayar-wajib-bulan-ini', authenticate, authorize('anggota'), simpananController.bayarSimpananWajibBulanIni);
router.get('/riwayat', authenticate, authorize('anggota'), simpananController.getRiwayat);
// Bendahara routes
router.get('/monitoring', authenticate, authorize('bendahara'), simpananController.getMonitoring);
router.post('/bulk-update', authenticate, authorize('bendahara'), simpananController.bulkUpdateSimpananWajib);

module.exports = router;
