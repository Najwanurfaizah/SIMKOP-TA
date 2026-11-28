const express = require('express');
const router = express.Router();
const pengaturanController = require('../controllers/pengaturanController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, authorize('bendahara'), pengaturanController.getPengaturan);
router.put('/', authenticate, authorize('bendahara'), pengaturanController.updatePengaturan);
router.get('/pengumuman', authenticate, authorize('anggota', 'bendahara', 'ketua', 'admin'), pengaturanController.getPengumuman);
router.put('/pengumuman', authenticate, authorize('bendahara', 'ketua'), pengaturanController.updatePengumuman);

module.exports = router;
