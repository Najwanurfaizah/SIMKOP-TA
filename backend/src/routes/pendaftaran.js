const express = require('express');
const router = express.Router();
const pendaftaranController = require('../controllers/pendaftaranController');
const { authenticate, authorize, requireEmailVerified } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Public Tracking Routes (Using Secure Time-Limited Token)
router.post('/request-tracking', pendaftaranController.requestTracking);
router.get('/track/:token', pendaftaranController.getTrackingStatus);
router.post('/track/:token/bayar-pokok', pendaftaranController.bayarPokokViaToken);
router.post('/track/:token/sync', pendaftaranController.syncTrackingPayment);

// Calon Anggota routes (Users with role 'anggota' but status 'calon')
router.get('/status', authenticate, authorize('anggota'), pendaftaranController.getStatus);
router.post('/form', authenticate, authorize('anggota'), pendaftaranController.submitForm);
router.post('/dokumen', authenticate, authorize('anggota'),
  upload.fields([
    { name: 'dokumen_ktp', maxCount: 1 },
    { name: 'dokumen_sk_kerja', maxCount: 1 },
    { name: 'dokumen_pendukung', maxCount: 1 }
  ]),
  pendaftaranController.uploadDokumen
);
router.post('/bayar-pokok', authenticate, authorize('anggota'), pendaftaranController.bayarSimpananPokok);

// Bendahara routes
router.get('/calon-anggota', authenticate, authorize('bendahara'), pendaftaranController.getCalonAnggota);
router.get('/calon-anggota/:id', authenticate, authorize('bendahara'), pendaftaranController.getDetailCalonAnggota);
router.put('/:id/perbaikan', authenticate, authorize('bendahara'), pendaftaranController.mintaPerbaikan);
router.put('/:id/approve', authenticate, authorize('bendahara'), pendaftaranController.approve);

module.exports = router;
