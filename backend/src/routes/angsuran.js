const express = require('express');
const router = express.Router();
const angsuranController = require('../controllers/angsuranController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, authorize('anggota'), angsuranController.getJadwal);
router.post('/:id/bayar', authenticate, authorize('anggota'), angsuranController.bayarAngsuran);
router.get('/riwayat', authenticate, authorize('anggota'), angsuranController.getRiwayat);

// Bendahara & Ketua monitoring routes
router.get('/monitoring', authenticate, authorize('bendahara', 'ketua'), angsuranController.getMonitoring);
router.post('/bulk-update', authenticate, authorize('bendahara'), angsuranController.bulkUpdateAngsuran);
router.post('/:id/catat-bayar', authenticate, authorize('bendahara'), angsuranController.catatPembayaranManual);
router.post('/catat-bayar', authenticate, authorize('bendahara'), angsuranController.catatPembayaranManual);

module.exports = router;
