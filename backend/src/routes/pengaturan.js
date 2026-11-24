const express = require('express');
const router = express.Router();
const pengaturanController = require('../controllers/pengaturanController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, authorize('bendahara'), pengaturanController.getPengaturan);
router.put('/', authenticate, authorize('bendahara'), pengaturanController.updatePengaturan);

module.exports = router;
