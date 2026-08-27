
const jwt = require('jsonwebtoken');
require('dotenv').config();
const mysql = require('mysql2/promise');

async function run() {
  const token = jwt.sign({ id: 7, role: 'anggota' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
  const BASE_URL = 'http://localhost:5000/api';

  console.log('--- TEST 1: SIMPANAN PAYMENT ---');
  let res = await fetch(`${BASE_URL}/simpanan/bayar-wajib`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ simpanan_id: 5 })
  });
  let data = await res.json();
  console.log(data);
  const simpananOrderId1 = data.orderId;

  console.log('\n--- TEST 1b: SIMPANAN PAYMENT (2nd Attempt) ---');
  res = await fetch(`${BASE_URL}/simpanan/bayar-wajib`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ simpanan_id: 5 })
  });
  data = await res.json();
  console.log(data);
  const simpananOrderId2 = data.orderId;

  console.log('\n--- TEST 2: ANGSURAN PAYMENT ---');
  res = await fetch(`${BASE_URL}/angsuran/1/bayar`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ nominal: 101000 })
  });
  data = await res.json();
  console.log(data);
  const angsuranOrderId = data.orderId;

  console.log('\n--- TEST 3: WEBHOOK (SETTLEMENT) ---');
  // Simulating Midtrans Webhook for Simpanan 1st Attempt
  const webhookUrl = `${BASE_URL}/pembayaran/notification`;
  res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      order_id: simpananOrderId1,
      transaction_status: 'settlement',
      transaction_id: 'midtrans-12345',
      payment_type: 'bank_transfer',
      fraud_status: 'accept'
    })
  });
  console.log('Webhook 1 Status:', res.status);

  console.log('\n--- TEST 4: IDEMPOTENCY ---');
  res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      order_id: simpananOrderId1,
      transaction_status: 'settlement',
      transaction_id: 'midtrans-12345',
      payment_type: 'bank_transfer',
      fraud_status: 'accept'
    })
  });
  console.log('Webhook 1 Status (Retry):', res.status);

  console.log('\n--- TEST 5: PAYMENT SYNC (ANGSURAN) ---');
  // Instead of webhook, try sync for Angsuran
  // Wait, sync reaches out to actual Midtrans API. It will fail for sandbox fake order!
  // So we will just use webhook to simulate it.
  res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      order_id: angsuranOrderId,
      transaction_status: 'settlement',
      transaction_id: 'midtrans-67890',
      payment_type: 'qris',
      fraud_status: 'accept'
    })
  });
  console.log('Webhook 2 Status:', res.status);

  console.log('\n--- TEST 6 & 7: DATABASE VERIFICATION ---');
  const conn = await mysql.createConnection({ host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASS, database: process.env.DB_NAME, port: process.env.DB_PORT || 3306 });
  
  const [trxs] = await conn.execute('SELECT id, user_id, tipe, jumlah, simpanan_id, angsuran_id, midtrans_order_id, midtrans_transaction_id, status FROM transaksi ORDER BY id DESC LIMIT 5');
  console.log('Latest Transaksi:');
  console.table(trxs);

  const [simps] = await conn.execute('SELECT id, anggota_id, jenis, status FROM simpanan WHERE id = 5');
  console.log('Simpanan 5:');
  console.table(simps);

  const [angs] = await conn.execute('SELECT id, anggota_id, status, jumlah_dibayar FROM angsuran WHERE id = 1');
  console.log('Angsuran 1:');
  console.table(angs);

  const [dups] = await conn.execute('SELECT midtrans_order_id, COUNT(*) as c FROM transaksi WHERE midtrans_order_id IS NOT NULL GROUP BY midtrans_order_id HAVING c > 1');
  console.log('Duplicate Orders:', dups.length);

  await conn.end();
}

run().catch(console.error);
