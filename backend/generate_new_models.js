const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, 'src', 'models');

const models = {
  'Role.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Role = sequelize.define('Role', {
  role_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nama_role: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  deskripsi: { type: DataTypes.STRING(255) }
}, {
  tableName: 'roles',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Role;`,

  'Dokumen.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Dokumen = sequelize.define('Dokumen', {
  dokumen_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pendaftaran_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  foto_ktp: { type: DataTypes.STRING(255) },
  pas_foto: { type: DataTypes.STRING(255) },
  tanda_tangan: { type: DataTypes.TEXT('long') }
}, {
  tableName: 'dokumen',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Dokumen;`,

  'AktivasiAkun.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AktivasiAkun = sequelize.define('AktivasiAkun', {
  aktivasi_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  anggota_id: { type: DataTypes.INTEGER, allowNull: false },
  token_hash: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  used_at: { type: DataTypes.DATE },
  status: { type: DataTypes.ENUM('aktif', 'digunakan', 'kadaluarsa'), defaultValue: 'aktif' }
}, {
  tableName: 'aktivasi_akun',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = AktivasiAkun;`,

  'Pencairan.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pencairan = sequelize.define('Pencairan', {
  pencairan_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pinjaman_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  tanggal_pencairan: { type: DataTypes.DATE },
  jumlah_pencairan: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
  bank_tujuan: { type: DataTypes.STRING(100) },
  no_rekening_tujuan: { type: DataTypes.STRING(50) },
  status: { type: DataTypes.ENUM('menunggu', 'dicairkan', 'gagal'), defaultValue: 'menunggu' },
  dicairkan_oleh: { type: DataTypes.INTEGER },
  keterangan: { type: DataTypes.TEXT }
}, {
  tableName: 'pencairan',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Pencairan;`,

  'ActivityLog.js': `const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ActivityLog = sequelize.define('ActivityLog', {
  activity_log_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER },
  activity_type: { type: DataTypes.STRING(100), allowNull: false },
  description: { type: DataTypes.TEXT },
  reference_type: { type: DataTypes.STRING(100) },
  reference_id: { type: DataTypes.INTEGER },
  ip_address: { type: DataTypes.STRING(45) },
  user_agent: { type: DataTypes.TEXT }
}, {
  tableName: 'activity_log',
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = ActivityLog;`,
};

for (const [filename, content] of Object.entries(models)) {
  fs.writeFileSync(path.join(modelsDir, filename), content);
}
console.log('New models generated successfully.');
