const { Transaksi, Simpanan, Angsuran, Pinjaman, Pendaftaran, Anggota, User, Notifikasi } = require('../models');
const { verifyNotification } = require('../services/midtransService');
const { sendNotificationEmail } = require('../services/emailService');

const processPaymentStatus = async (notification) => {
  const { order_id: orderId, transaction_id: transactionId, transaction_status: transactionStatus, payment_type: paymentType, fraud_status: fraudStatus, status_code: statusCode, ...raw_response } = notification;

  // Map Midtrans status to our status
  let status = 'pending';
  if (transactionStatus === 'capture' || transactionStatus === 'settlement') {
    status = 'settlement';
  } else if (transactionStatus === 'deny') {
    status = 'deny';
  } else if (transactionStatus === 'cancel') {
    status = 'cancel';
  } else if (transactionStatus === 'expire') {
    status = 'expire';
  } else if (transactionStatus === 'refund' || transactionStatus === 'failure') { // Midtrans sometimes sends failure
    status = 'failure';
  }

  // Find existing transaction
  const transaksi = await Transaksi.findOne({ where: { midtrans_order_id: orderId } });

  if (!transaksi) {
    console.log('Transaction not found for order:', orderId);
    return;
  }

  // Idempotency check: if transaction is already settled/expire/cancel, don't re-process
  if (['settlement', 'deny', 'cancel', 'expire', 'failure'].includes(transaksi.status)) {
    console.log(`Transaction ${orderId} is already ${transaksi.status}, ignoring webhook.`);
    return;
  }

  // Update existing transaction
  await transaksi.update({
    midtrans_transaction_id: transactionId,
    payment_type: paymentType,
    transaction_status: transactionStatus,
    fraud_status: fraudStatus,
    status_code: statusCode,
    status,
    paid_at: status === 'settlement' ? new Date() : null,
    raw_response: JSON.stringify(notification)
  });

  // If payment successful, update related records
  if (status === 'settlement') {
    if (transaksi.tipe === 'simpanan_pokok' || transaksi.tipe === 'simpanan_wajib' || transaksi.tipe === 'simpanan_sukarela') {
      const simpanan = await Simpanan.findByPk(transaksi.simpanan_id);
      if (simpanan && simpanan.status !== 'lunas') { // Only process if not already processed
        await simpanan.update({
          status: 'lunas',
          tanggal_pembayaran: new Date()
        });

        // If simpanan pokok, update pendaftaran status
        if (transaksi.tipe === 'simpanan_pokok') {
          const anggota = await Anggota.findByPk(simpanan.anggota_id);
          const pendaftaran = await Pendaftaran.findOne({ where: { anggota_id: anggota.anggota_id } });
          if (pendaftaran && pendaftaran.status_pendaftaran === 'menunggu_pembayaran') {
            await pendaftaran.update({ status_pendaftaran: 'menunggu_verifikasi' });
          }

          // Also set anggota to aktif automatically for simpanan pokok if it's the expected flow
          // (In some flows, bendahara verifies first. Assuming we wait for bendahara's approval in pendaftaran)
        }

        // Send notification
        const user = await User.findByPk(transaksi.user_id);
        const jenis = transaksi.tipe === 'simpanan_pokok' ? 'Simpanan Pokok' : (transaksi.tipe === 'simpanan_wajib' ? 'Simpanan Wajib' : 'Simpanan Sukarela');

        await Notifikasi.create({
          user_id: transaksi.user_id,
          judul: `Pembayaran ${jenis} Berhasil`,
          pesan: `Pembayaran ${jenis} sebesar Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')} berhasil.`,
          tipe: 'pembayaran',
          link: '/simpanan'
        });

        if (user) {
          await sendNotificationEmail(
            user.email,
            `Pembayaran ${jenis} Berhasil`,
            `<p>Pembayaran ${jenis} sebesar <strong>Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')}</strong> telah berhasil.</p>`
          ).catch(e => console.log('Email failed (ignored)', e.message));
        }
      }
    }

    if (transaksi.tipe === 'angsuran') {
      const angsuran = await Angsuran.findByPk(transaksi.angsuran_id, {
        include: [{ model: Pinjaman, as: 'pinjaman' }]
      });
      if (angsuran && angsuran.status !== 'lunas') {
        const totalDibayarSekarang = parseFloat(angsuran.jumlah_dibayar || 0) + parseFloat(transaksi.jumlah);
        const totalTagihan = parseFloat(angsuran.total_angsuran);

        let newStatus = 'sebagian';
        if (totalDibayarSekarang >= totalTagihan) {
          newStatus = 'lunas';
        }

        await angsuran.update({
          jumlah_dibayar: totalDibayarSekarang,
          status: newStatus,
          tanggal_bayar: newStatus === 'lunas' ? new Date() : angsuran.tanggal_bayar
        });

        // Check if all installments are paid
        const unpaidCount = await Angsuran.count({
          where: { pinjaman_id: angsuran.pinjaman_id, status: { [require('sequelize').Op.ne]: 'lunas' } }
        });

        if (unpaidCount === 0) {
          await Pinjaman.update(
            { status: 'selesai' }, // the enum is selesai
            { where: { pinjaman_id: angsuran.pinjaman_id } }
          );
        }

        // Notify
        await Notifikasi.create({
          user_id: transaksi.user_id,
          judul: 'Pembayaran Angsuran Diterima',
          pesan: `Pembayaran angsuran ke-${angsuran.angsuran_ke} sebesar Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')} berhasil. Status: ${newStatus === 'lunas' ? 'Lunas' : 'Sebagian'}`,
          tipe: 'pembayaran',
          link: '/angsuran'
        });

        const user = await User.findByPk(transaksi.user_id);
        if (user) {
          await sendNotificationEmail(
            user.email,
            'Pembayaran Angsuran Berhasil',
            `<p>Pembayaran angsuran ke-${angsuran.angsuran_ke} sebesar <strong>Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')}</strong> telah berhasil.</p>`
          ).catch(e => console.log('Email failed (ignored)', e.message));
        }
      }
    }
  }
};

// Handle Midtrans webhook notification
exports.handleNotification = async (req, res) => {
  try {
    const notification = await verifyNotification(req.body);
    // Adapting camelCase wrapper from verifyNotification back to snake_case equivalent or mapping manually
    await processPaymentStatus({
      order_id: notification.orderId || notification.order_id,
      transaction_id: notification.transactionId || notification.transaction_id,
      transaction_status: notification.transactionStatus || notification.transaction_status,
      payment_type: notification.paymentType || notification.payment_type,
      fraud_status: notification.fraudStatus || notification.fraud_status,
      status_code: notification.statusCode || notification.status_code
    });

    res.status(200).json({ message: 'OK' });
  } catch (error) {
    console.error('Webhook notification error:', error);
    res.status(200).json({ message: 'OK' }); // Always return 200 to Midtrans
  }
};

// Get payment status
exports.getStatus = async (req, res) => {
  try {
    const transaksi = await Transaksi.findOne({
      where: { midtrans_order_id: req.params.orderId }
    });

    if (!transaksi) {
      return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
    }

    res.json({ transaksi });
  } catch (error) {
    console.error('Get payment status error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
};

// Manually sync transaction status from Midtrans (useful for localhost testing without webhooks)
exports.syncStatus = async (req, res) => {
  try {
    const { order_id } = req.body;
    if (!order_id) return res.status(400).json({ message: 'Order ID dibutuhkan.' });

    const { coreApi } = require('../config/midtrans');

    try {
      const midtransStatus = await coreApi.transaction.status(order_id);

      // Call the DB update logic directly
      await processPaymentStatus({
        order_id: midtransStatus.order_id,
        transaction_id: midtransStatus.transaction_id,
        transaction_status: midtransStatus.transaction_status,
        payment_type: midtransStatus.payment_type,
        fraud_status: midtransStatus.fraud_status,
        status_code: midtransStatus.status_code
      });

      res.status(200).json({ message: 'Sync successful' });

    } catch (midtransErr) {
      console.error('Midtrans sync error:', midtransErr);
      res.status(500).json({ message: 'Gagal mengecek status ke Midtrans' });
    }
  } catch (error) {
    console.error('Sync error:', error);
    res.status(500).json({ message: 'Terjadi kesalahan server saat sinkronisasi.' });
  }
};
