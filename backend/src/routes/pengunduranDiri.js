const express = require('express');
const router = express.Router();
const pengunduranDiriController = require('../controllers/pengunduranDiriController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Anggota routes
router.post('/ajukan', authenticate, authorize('anggota'), pengunduranDiriController.ajukan);
router.get('/status', authenticate, authorize('anggota'), pengunduranDiriController.getStatus);

// Bendahara routes
router.get('/daftar', authenticate, authorize('bendahara'), pengunduranDiriController.getDaftar);
router.put('/:id/approve', authenticate, authorize('bendahara'), pengunduranDiriController.approve);
router.put('/:id/reject', authenticate, authorize('bendahara'), pengunduranDiriController.reject);
router.put('/:id/transfer', authenticate, authorize('bendahara'), upload.single('bukti_transfer'), pengunduranDiriController.uploadBuktiTransfer);

module.exports = router;
