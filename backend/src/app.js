const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

// Security HTTP headers (cross-origin resource policy agar preview gambar/dokumen terautentikasi tetap berjalan)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Rate limiting untuk mencegah brute-force pada endpoint sensitif
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak percobaan. Silakan coba lagi dalam 15 menit.' }
});

const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Terlalu banyak permintaan dari IP ini. Silakan coba lagi nanti.' }
});

// Middleware
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || /^http:\/\/localhost:\d+$/.test(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api/auth/login', authRateLimiter);
app.use('/api/auth/register', authRateLimiter);
app.use('/api/auth/forgot-password', authRateLimiter);
app.use('/api/auth/reset-password', authRateLimiter);
app.use('/api/auth/aktivasi', authRateLimiter);
app.use('/api/pendaftaran/request-tracking', authRateLimiter);
app.use('/api', generalApiLimiter);

// Protected file access for uploads (requires authentication & ownership/role check)
app.use('/uploads', require('./routes/uploads'));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/pendaftaran', require('./routes/pendaftaran'));
app.use('/api/anggota', require('./routes/anggota'));
app.use('/api/simpanan', require('./routes/simpanan'));
app.use('/api/pinjaman', require('./routes/pinjaman'));
app.use('/api/angsuran', require('./routes/angsuran'));
app.use('/api/pengunduran-diri', require('./routes/pengunduranDiri'));
app.use('/api/pembayaran', require('./routes/pembayaran'));
app.use('/api/notifikasi', require('./routes/notifikasi'));
app.use('/api/laporan', require('./routes/laporan'));
app.use('/api/pengaturan', require('./routes/pengaturan'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/buku-anggota', require('./routes/bukuAnggota'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'SIMKOP Server is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);

  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Ukuran file terlalu besar. Maksimal 5MB.' });
    }
    return res.status(400).json({ message: err.message });
  }

  const isProd = process.env.NODE_ENV === 'production';
  res.status(500).json({
    message: 'Terjadi kesalahan server.',
    ...(isProd ? {} : { error: err.message })
  });
});

module.exports = app;
