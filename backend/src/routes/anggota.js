const express = require('express');
const router = express.Router();
const anggotaController = require('../controllers/anggotaController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Anggota routes
router.get('/profil', authenticate, authorize('anggota', 'bendahara', 'ketua'), anggotaController.getProfil);
router.put('/profil', authenticate, authorize('anggota', 'bendahara', 'ketua'), upload.single('foto'), anggotaController.editProfil);

// Bendahara routes
router.get('/', authenticate, authorize('bendahara'), anggotaController.getDaftarAnggota);
router.post('/lama', authenticate, authorize('bendahara'), anggotaController.tambahAnggotaLama);
router.post('/import', authenticate, authorize('bendahara'), upload.single('file'), anggotaController.importAnggotaLamaExcel);
router.get('/:id', authenticate, authorize('bendahara'), anggotaController.getDetailAnggota);
router.put('/:id', authenticate, authorize('bendahara'), anggotaController.editAnggota);
router.put('/:id/nonaktifkan', authenticate, authorize('bendahara', 'ketua'), anggotaController.nonaktifkanAnggota);

module.exports = router;
