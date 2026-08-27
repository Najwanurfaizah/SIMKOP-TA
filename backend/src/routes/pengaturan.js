const express = require('express');
const router = express.Router();
const pengaturanController = require('../controllers/pengaturanController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, authorize('bendahara'), pengaturanController.getPengaturan);
router.put('/', authenticate, authorize('bendahara'), pengaturanController.updatePengaturan);
router.get('/ketua', authenticate, authorize('bendahara'), pengaturanController.getAkunKetua);
router.post('/ketua', authenticate, authorize('bendahara'), pengaturanController.createAkunKetua);
router.put('/ketua/:id', authenticate, authorize('bendahara'), pengaturanController.updateAkunKetua);

module.exports = router;
