const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

// Public
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/verify-email/:token', authController.verifyEmail);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password/:token', authController.resetPassword);
router.post('/aktivasi/:token', authController.aktivasiAkun);

// Authenticated
router.get('/me', authenticate, authController.getMe);
router.post('/resend-verification', authenticate, authController.resendVerification);
router.put('/change-password', authenticate, authController.changePassword);

module.exports = router;
