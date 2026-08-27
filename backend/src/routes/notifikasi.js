const express = require('express');
const router = express.Router();
const notifikasiController = require('../controllers/notifikasiController');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, notifikasiController.getNotifikasi);
router.put('/:id/read', authenticate, notifikasiController.markAsRead);
router.put('/read-all', authenticate, notifikasiController.markAllAsRead);

module.exports = router;
