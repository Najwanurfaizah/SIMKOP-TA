const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');

const app = express();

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

// Static files for uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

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

  res.status(500).json({ message: 'Terjadi kesalahan server.', error: err.message });
});

module.exports = app;
