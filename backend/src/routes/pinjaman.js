const express = require('express');
const router = express.Router();
const pinjamanController = require('../controllers/pinjamanController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Anggota routes
router.post('/ajukan', authenticate, authorize('anggota'), pinjamanController.ajukanPinjaman);
router.get('/saya', authenticate, authorize('anggota'), pinjamanController.getPinjaman);
router.put('/:id/batal', authenticate, authorize('anggota'), pinjamanController.batalkanPinjaman);

// Bendahara routes
router.get('/daftar', authenticate, authorize('bendahara'), pinjamanController.getDaftarPinjaman);
router.put('/:id/review', authenticate, authorize('bendahara'), pinjamanController.reviewPinjaman);
router.put('/:id/kirim-ketua', authenticate, authorize('bendahara'), pinjamanController.reviewPinjaman);
router.put('/:id/cairkan', authenticate, authorize('bendahara'), upload.single('bukti_pencairan'), pinjamanController.cairkanPinjaman);
router.get('/:id/preview-pencairan', authenticate, authorize('bendahara'), pinjamanController.getPreviewPencairan);
router.post('/:id/pelunasan-dipercepat', authenticate, authorize('bendahara'), pinjamanController.pelunasanDipercepat);

// Ketua routes
router.get('/menunggu', authenticate, authorize('ketua'), pinjamanController.getPinjamanMenunggu);
router.get('/riwayat-approval', authenticate, authorize('ketua'), pinjamanController.getRiwayatApproval);
router.put('/:id/approve', authenticate, authorize('ketua'), pinjamanController.approvePinjaman);
router.put('/:id/reject', authenticate, authorize('ketua'), pinjamanController.rejectPinjaman);

// Shared routes
router.get('/:id', authenticate, pinjamanController.getDetail);

module.exports = router;
