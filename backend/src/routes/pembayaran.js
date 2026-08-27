const express = require('express');
const router = express.Router();
const pembayaranController = require('../controllers/pembayaranController');
const { authenticate } = require('../middleware/auth');

// Midtrans webhook - no auth required
router.post('/notification', pembayaranController.handleNotification);

// Get payment status
router.get('/status/:orderId', authenticate, pembayaranController.getStatus);

// Sync payment status manually
router.post('/sync', authenticate, pembayaranController.syncStatus);

module.exports = router;
