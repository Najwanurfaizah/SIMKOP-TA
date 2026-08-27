const mysql = require('mysql2/promise');
require('dotenv').config();

async function run() {
  const conn = await mysql.createConnection({ host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_NAME, port: process.env.DB_PORT || 3306 });
  const [angs] = await conn.execute('SELECT id, status FROM angsuran WHERE anggota_id = 5');
  console.log('Angsuran:', angs);
  
  if (angs.length === 0) {
    console.log('Creating dummy pinjaman and angsuran for test...');
    const [resP] = await conn.execute("INSERT INTO pinjaman (anggota_id, nomor_pinjaman, jumlah_pinjaman, jenis_pinjaman, jasa_pinjaman_persen, total_jasa, total_bayar, lama_angsuran, status, created_at, updated_at) VALUES (5, 'PJ-TEST-001', 1000000, 'biasa', 1, 10000, 1010000, 10, 'disetujui', NOW(), NOW())");
    const pinjamanId = resP.insertId;
    await conn.execute("INSERT INTO angsuran (pinjaman_id, anggota_id, angsuran_ke, jumlah_pokok, jumlah_jasa, total_angsuran, jumlah_dibayar, status, created_at, updated_at) VALUES (?, 5, 1, 100000, 1000, 101000, 0, 'belum_bayar', NOW(), NOW())", [pinjamanId]);
    console.log('Dummy angsuran created.');
  }

  await conn.end();
}
run().catch(console.error);
