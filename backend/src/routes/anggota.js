const express = require('express');
const router = express.Router();
const anggotaController = require('../controllers/anggotaController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const uploadExcel = require('../middleware/uploadExcel');

// ===== Anggota & shared routes =====
router.get('/profil', authenticate, authorize('anggota', 'bendahara', 'ketua', 'admin'), anggotaController.getProfil);
router.put('/profil', authenticate, authorize('anggota', 'bendahara', 'ketua', 'admin'), upload.single('foto'), anggotaController.editProfil);

// ===== Bendahara — Daftar Anggota =====
router.get('/', authenticate, authorize('bendahara'), anggotaController.getDaftarAnggota);

// ===== Bendahara — Tambah Anggota Lama Manual =====
// no_anggota dan tanggal_bergabung WAJIB dari data historis
router.post('/lama', authenticate, authorize('bendahara'), anggotaController.tambahAnggotaLama);

// ===== Bendahara — Import Excel (Template, validate → confirm) =====
// Download Template Excel: /import/template/anggota, /import/template/simpanan, /import/template/pinjaman
router.get('/import/template/:type', authenticate, authorize('bendahara'), anggotaController.downloadTemplateExcel);

// Step 1: Validasi 3 file Excel tanpa commit ke DB
router.post(
  '/import/validate',
  authenticate,
  authorize('bendahara'),
  uploadExcel.fields([
    { name: 'anggota', maxCount: 1 },
    { name: 'simpanan', maxCount: 1 },
    { name: 'pinjaman', maxCount: 1 }
  ]),
  anggotaController.validateImportExcel
);

// Step 2: Konfirmasi import — upload ulang 3 file, re-validate, dan simpan ke DB dengan transaction
router.post(
  '/import/confirm',
  authenticate,
  authorize('bendahara'),
  uploadExcel.fields([
    { name: 'anggota', maxCount: 1 },
    { name: 'simpanan', maxCount: 1 },
    { name: 'pinjaman', maxCount: 1 }
  ]),
  anggotaController.confirmImportExcel
);

// ===== Bendahara — Detail & Edit Anggota =====
router.get('/:id', authenticate, authorize('bendahara'), anggotaController.getDetailAnggota);
router.put('/:id', authenticate, authorize('bendahara'), anggotaController.editAnggota);
router.post('/:id/regenerate-aktivasi', authenticate, authorize('admin'), anggotaController.regenerateAktivasiToken);
router.put('/:id/nonaktifkan', authenticate, authorize('admin'), anggotaController.nonaktifkanAnggota);

// ===== Bendahara — Histori Manual (per anggota) =====
router.post('/:id/simpanan-historis', authenticate, authorize('bendahara'), anggotaController.tambahSimpananHistoris);
router.post('/:id/pinjaman-historis', authenticate, authorize('bendahara'), anggotaController.tambahPinjamanHistoris);
router.post('/:id/angsuran-historis', authenticate, authorize('bendahara'), anggotaController.tambahAngsuranHistoris);
router.post('/:id/pencairan-historis', authenticate, authorize('bendahara'), anggotaController.tambahPencairanHistoris);

module.exports = router;

