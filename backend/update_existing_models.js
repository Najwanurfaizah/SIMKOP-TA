const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, 'src', 'models');

const models = {
  'User.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  user_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  role_id: { type: DataTypes.INTEGER, allowNull: false },
  email: { type: DataTypes.STRING(100), allowNull: false, unique: true, validate: { isEmail: true } },
  password: { type: DataTypes.STRING(255), allowNull: false },
  nama_lengkap: { type: DataTypes.STRING(150) },
  no_hp: { type: DataTypes.STRING(20) },
  foto_profil: { type: DataTypes.STRING(255) },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  last_login: { type: DataTypes.DATE },
  // Compatibility virtual fields for frontend
  role: {
    type: DataTypes.VIRTUAL,
    get() {
      // Must eager load 'Role' alias as 'userRole' or similar
      return this.userRole ? this.userRole.nama_role.toLowerCase() : undefined;
    }
  },
  id: {
    type: DataTypes.VIRTUAL,
    get() { return this.user_id; }
  },
  is_email_verified: {
    type: DataTypes.VIRTUAL,
    get() { return this.is_active; }
  }
}, {
  tableName: 'users',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = User;`,

  'Anggota.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Anggota = sequelize.define('Anggota', {
  anggota_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, unique: true },
  no_anggota: { type: DataTypes.STRING(50), unique: true },
  nip_nik: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  nama_lengkap: { type: DataTypes.STRING(150), allowNull: false },
  tempat_lahir: { type: DataTypes.STRING(100) },
  tanggal_lahir: { type: DataTypes.DATEONLY },
  jenis_kelamin: { type: DataTypes.ENUM('L', 'P') },
  alamat: { type: DataTypes.TEXT },
  no_hp: { type: DataTypes.STRING(20) },
  status_kepegawaian: { type: DataTypes.ENUM('pns', 'non_pns'), allowNull: false },
  unit_kerja: { type: DataTypes.STRING(150) },
  jabatan: { type: DataTypes.STRING(100) },
  pangkat_golongan: { type: DataTypes.STRING(100) },
  no_rekening: { type: DataTypes.STRING(50) },
  bank: { type: DataTypes.STRING(100) },
  status_keanggotaan: { 
    type: DataTypes.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'aktif', 'ditolak', 'mengundurkan_diri', 'nonaktif'),
    defaultValue: 'menunggu_pembayaran' 
  },
  tanggal_daftar: { type: DataTypes.DATEONLY },
  tanggal_bergabung: { type: DataTypes.DATEONLY },
  tanggal_keluar: { type: DataTypes.DATEONLY },
  
  // Compatibility virtual fields for frontend
  id: {
    type: DataTypes.VIRTUAL,
    get() { return this.anggota_id; }
  },
  foto: {
    type: DataTypes.VIRTUAL,
    get() { return this.user ? this.user.foto_profil : null; }
  }
}, {
  tableName: 'anggota',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Anggota;`,

  'Pendaftaran.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pendaftaran = sequelize.define('Pendaftaran', {
  pendaftaran_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  nip_nik: { type: DataTypes.STRING(50), allowNull: false },
  nama_lengkap: { type: DataTypes.STRING(150), allowNull: false },
  jenis_kelamin: { type: DataTypes.ENUM('L', 'P'), allowNull: false },
  tempat_lahir: { type: DataTypes.STRING(100) },
  tanggal_lahir: { type: DataTypes.DATEONLY },
  alamat: { type: DataTypes.TEXT },
  no_hp: { type: DataTypes.STRING(20) },
  unit_kerja: { type: DataTypes.STRING(150) },
  jabatan: { type: DataTypes.STRING(100) },
  pangkat_golongan: { type: DataTypes.STRING(100) },
  status_kepegawaian: { type: DataTypes.ENUM('pns', 'non_pns'), allowNull: false },
  status_pendaftaran: { 
    type: DataTypes.ENUM('menunggu_pembayaran', 'menunggu_verifikasi', 'perlu_perbaikan', 'disetujui', 'ditolak'),
    defaultValue: 'menunggu_pembayaran'
  },
  catatan_verifikasi: { type: DataTypes.TEXT },
  diverifikasi_oleh: { type: DataTypes.INTEGER },
  tanggal_verifikasi: { type: DataTypes.DATE },
  submitted_at: { type: DataTypes.DATE },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pendaftaran_id; } },
  status: { type: DataTypes.VIRTUAL, get() { return this.status_pendaftaran; } }
}, {
  tableName: 'pendaftaran_anggota',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pendaftaran;`,

  'Simpanan.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Simpanan = sequelize.define('Simpanan', {
  simpanan_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  jenis: { type: DataTypes.ENUM('pokok', 'wajib', 'sukarela'), allowNull: false },
  jumlah: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  status: { type: DataTypes.ENUM('belum_bayar', 'pending', 'lunas', 'gagal'), defaultValue: 'belum_bayar' },
  tanggal_pembayaran: { type: DataTypes.DATE },
  keterangan: { type: DataTypes.TEXT },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.simpanan_id; } }
}, {
  tableName: 'simpanan',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Simpanan;`,

  'Pinjaman.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pinjaman = sequelize.define('Pinjaman', {
  pinjaman_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  nomor_pinjaman: { type: DataTypes.STRING(50), unique: true },
  jenis_pinjaman: { type: DataTypes.ENUM('pertama', 'berikutnya'), allowNull: false },
  jumlah_pinjaman: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  tenor: { type: DataTypes.INTEGER, allowNull: false },
  tujuan: { type: DataTypes.TEXT, allowNull: false },
  status: { 
    type: DataTypes.ENUM('diajukan', 'ditinjau', 'disetujui_ketua', 'ditolak_bendahara', 'ditolak_ketua', 'dicairkan', 'selesai'),
    defaultValue: 'diajukan'
  },
  tanggal_pengajuan: { type: DataTypes.DATE },
  reviewed_by: { type: DataTypes.INTEGER },
  tanggal_review: { type: DataTypes.DATE },
  catatan_bendahara: { type: DataTypes.TEXT },
  approved_by: { type: DataTypes.INTEGER },
  tanggal_persetujuan: { type: DataTypes.DATE },
  catatan_ketua: { type: DataTypes.TEXT },
  rejected_by: { type: DataTypes.INTEGER },
  catatan_penolakan: { type: DataTypes.TEXT },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pinjaman_id; } }
}, {
  tableName: 'pinjaman',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pinjaman;`,

  'Angsuran.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Angsuran = sequelize.define('Angsuran', {
  angsuran_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pinjaman_id: { type: DataTypes.INTEGER, allowNull: false },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  angsuran_ke: { type: DataTypes.INTEGER, allowNull: false },
  jumlah_pokok: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  jumlah_jasa: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  total_angsuran: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  jumlah_dibayar: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  jatuh_tempo: { type: DataTypes.DATEONLY },
  tanggal_bayar: { type: DataTypes.DATE },
  status: { type: DataTypes.ENUM('belum_bayar', 'pending', 'sebagian', 'lunas', 'terlambat'), defaultValue: 'belum_bayar' },
  denda: { type: DataTypes.DECIMAL(15, 2), defaultValue: 0 },
  keterangan: { type: DataTypes.TEXT },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.angsuran_id; } }
}, {
  tableName: 'angsuran',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Angsuran;`,

  'Transaksi.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Transaksi = sequelize.define('Transaksi', {
  transaksi_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  simpanan_id: { type: DataTypes.INTEGER },
  angsuran_id: { type: DataTypes.INTEGER },
  tipe: { type: DataTypes.ENUM('simpanan_pokok', 'simpanan_wajib', 'simpanan_sukarela', 'angsuran'), allowNull: false },
  jumlah: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  midtrans_order_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  midtrans_transaction_id: { type: DataTypes.STRING(100) },
  payment_type: { type: DataTypes.STRING(50) },
  transaction_status: { type: DataTypes.STRING(50) },
  fraud_status: { type: DataTypes.STRING(50) },
  status_code: { type: DataTypes.STRING(10) },
  snap_token: { type: DataTypes.TEXT },
  redirect_url: { type: DataTypes.TEXT },
  status: { type: DataTypes.ENUM('pending', 'settlement', 'expire', 'cancel', 'deny', 'failure'), defaultValue: 'pending' },
  paid_at: { type: DataTypes.DATE },
  raw_response: { type: DataTypes.TEXT },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.transaksi_id; } },
  order_id: { type: DataTypes.VIRTUAL, get() { return this.midtrans_order_id; } }
}, {
  tableName: 'transaksi',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Transaksi;`,

  'PengunduranDiri.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PengunduranDiri = sequelize.define('PengunduranDiri', {
  pengunduran_diri_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  alasan: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.ENUM('diajukan', 'ditinjau', 'disetujui', 'ditolak'), defaultValue: 'diajukan' },
  tanggal_pengajuan: { type: DataTypes.DATE },
  tanggal_persetujuan: { type: DataTypes.DATE },
  disetujui_oleh: { type: DataTypes.INTEGER },
  catatan: { type: DataTypes.TEXT },
  tanda_tangan: { type: DataTypes.TEXT },
  bank_pengembalian: { type: DataTypes.STRING(100) },
  no_rekening_pengembalian: { type: DataTypes.STRING(50) },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.pengunduran_diri_id; } }
}, {
  tableName: 'pengunduran_diri',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = PengunduranDiri;`,

  'Notifikasi.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Notifikasi = sequelize.define('Notifikasi', {
  notifikasi_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  judul: { type: DataTypes.STRING(150), allowNull: false },
  pesan: { type: DataTypes.TEXT, allowNull: false },
  tipe: { type: DataTypes.STRING(50) },
  link: { type: DataTypes.STRING(255) },
  is_read: { type: DataTypes.BOOLEAN, defaultValue: false },
  read_at: { type: DataTypes.DATE },

  // Compatibility virtual fields
  id: { type: DataTypes.VIRTUAL, get() { return this.notifikasi_id; } }
}, {
  tableName: 'notifikasi',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Notifikasi;`
};

for (const [filename, content] of Object.entries(models)) {
  fs.writeFileSync(path.join(modelsDir, filename), content);
}
console.log('Existing models updated successfully.');
