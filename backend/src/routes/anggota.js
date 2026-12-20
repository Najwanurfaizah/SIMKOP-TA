const express = require('express');
const router = express.Router();
const anggotaController = require('../controllers/anggotaController');
const migrasiController = require('../controllers/migrasiController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const uploadExcel = require('../middleware/uploadExcel');

// ===== Anggota & shared routes =====
router.get('/profil', authenticate, authorize('anggota', 'bendahara', 'ketua', 'admin'), anggotaController.getProfil);
router.put('/profil', authenticate, authorize('anggota', 'bendahara', 'ketua', 'admin'), upload.single('foto'), anggotaController.editProfil);

// ===== Bendahara — Daftar Anggota =====
router.get('/', authenticate, authorize('bendahara'), anggotaController.getDaftarAnggota);

// ===== Bendahara — Tambah Anggota Lama Manual =====
router.post('/lama', authenticate, authorize('bendahara'), migrasiController.tambahAnggotaLama);

// ===== Bendahara — Import Excel (Template, validate → confirm) =====
router.get('/import/template/:type', authenticate, authorize('bendahara'), migrasiController.downloadTemplateExcel);

router.post(
  '/import/validate',
  authenticate,
  authorize('bendahara'),
  uploadExcel.fields([
    { name: 'anggota', maxCount: 1 },
    { name: 'simpanan', maxCount: 1 },
    { name: 'pinjaman', maxCount: 1 }
  ]),
  migrasiController.validateImportExcel
);

router.post(
  '/import/confirm',
  authenticate,
  authorize('bendahara'),
  uploadExcel.fields([
    { name: 'anggota', maxCount: 1 },
    { name: 'simpanan', maxCount: 1 },
    { name: 'pinjaman', maxCount: 1 }
  ]),
  migrasiController.confirmImportExcel
);

// ===== Bendahara — Detail & Edit Anggota =====
router.get('/:id', authenticate, authorize('bendahara'), anggotaController.getDetailAnggota);
router.put('/:id', authenticate, authorize('bendahara'), anggotaController.editAnggota);
router.post('/:id/regenerate-aktivasi', authenticate, authorize('admin'), anggotaController.regenerateAktivasiToken);
router.put('/:id/nonaktifkan', authenticate, authorize('admin'), anggotaController.nonaktifkanAnggota);

// ===== Bendahara — Histori Manual (per anggota) =====
router.post('/:id/simpanan-historis', authenticate, authorize('bendahara'), migrasiController.tambahSimpananHistoris);
router.post('/:id/pinjaman-historis', authenticate, authorize('bendahara'), migrasiController.tambahPinjamanHistoris);
router.post('/:id/angsuran-historis', authenticate, authorize('bendahara'), migrasiController.tambahAngsuranHistoris);
router.post('/:id/pencairan-historis', authenticate, authorize('bendahara'), migrasiController.tambahPencairanHistoris);

module.exports = router;
