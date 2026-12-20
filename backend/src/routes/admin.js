const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

// Audit Log monitoring (dapat diakses oleh Admin dan Ketua untuk pengawasan & akuntabilitas)
router.get('/activity-logs', authenticate, authorize('admin', 'ketua'), adminController.getActivityLogs);

// All remaining admin routes require authentication and role 'admin'
router.use(authenticate, authorize('admin'));

// 1. Stats
router.get('/stats', adminController.getStats);

// 2. Kelola Akun Anggota
router.get('/anggota', adminController.getDaftarAnggota);
router.get('/anggota/:id', adminController.getDetailAnggota);
router.post('/anggota/:id/regenerate-aktivasi', adminController.regenerateAktivasiAnggota);
router.put('/anggota/:id/toggle-status', adminController.toggleStatusAnggota);
router.put('/anggota/:id/reset-password', adminController.resetPasswordAnggota);

// 3. Kelola Akun Bendahara
router.get('/bendahara', adminController.getDaftarBendahara);
router.post('/bendahara', adminController.createAkunBendahara);
router.put('/bendahara/:id', adminController.updateAkunBendahara);
router.put('/bendahara/:id/reset-password', adminController.resetPasswordBendahara);
router.put('/bendahara/:id/toggle-status', adminController.toggleStatusBendahara);

// 4. Kelola Akun Ketua
router.get('/ketua', adminController.getDaftarKetua);
router.post('/ketua', adminController.createAkunKetua);
router.put('/ketua/:id', adminController.updateAkunKetua);
router.put('/ketua/:id/reset-password', adminController.resetPasswordKetua);
router.put('/ketua/:id/toggle-status', adminController.toggleStatusKetua);

module.exports = router;
