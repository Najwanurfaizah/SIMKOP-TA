const transaksiRepository = require('../repositories/transaksiRepository');
const simpananRepository = require('../repositories/simpananRepository');
const anggotaRepository = require('../repositories/anggotaRepository');
const pendaftaranRepository = require('../repositories/pendaftaranRepository');
const userRepository = require('../repositories/userRepository');
const notifikasiRepository = require('../repositories/notifikasiRepository');
const angsuranRepository = require('../repositories/angsuranRepository');
const pinjamanRepository = require('../repositories/pinjamanRepository');
const { sendNotificationEmail } = require('./emailService');
const { Angsuran } = require('../models');
const { Op } = require('sequelize');

class PembayaranService {
  async processPaymentStatus(notification) {
    const { order_id: orderId, transaction_id: transactionId, transaction_status: transactionStatus, payment_type: paymentType, fraud_status: fraudStatus, status_code: statusCode, ...raw_response } = notification;

    let status = 'pending';
    if (transactionStatus === 'capture' || transactionStatus === 'settlement') {
      status = 'settlement';
    } else if (transactionStatus === 'deny') {
      status = 'deny';
    } else if (transactionStatus === 'cancel') {
      status = 'cancel';
    } else if (transactionStatus === 'expire') {
      status = 'expire';
    } else if (transactionStatus === 'refund' || transactionStatus === 'failure') {
      status = 'failure';
    }

    const transaksi = await transaksiRepository.findByMidtransOrderId(orderId);
    if (!transaksi) {
      console.log('Transaction not found for order:', orderId);
      return;
    }

    if (['settlement', 'deny', 'cancel', 'expire', 'failure'].includes(transaksi.status)) {
      console.log(`Transaction ${orderId} is already ${transaksi.status}, ignoring webhook.`);
      return;
    }

    await transaksiRepository.update(transaksi, {
      midtrans_transaction_id: transactionId,
      payment_type: paymentType,
      transaction_status: transactionStatus,
      fraud_status: fraudStatus,
      status_code: statusCode,
      status,
      paid_at: status === 'settlement' ? new Date() : null,
      raw_response: JSON.stringify(notification)
    });

    if (status === 'settlement') {
      if (transaksi.tipe === 'simpanan_pokok' || transaksi.tipe === 'simpanan_wajib') {
        const simpanan = await simpananRepository.findById(transaksi.simpanan_id);
        if (simpanan && simpanan.status !== 'lunas') {
          await simpananRepository.update(simpanan, {
            status: 'lunas',
            tanggal_pembayaran: new Date()
          });

          if (transaksi.tipe === 'simpanan_pokok') {
            const anggota = await anggotaRepository.findById(simpanan.anggota_id);
            const pendaftaran = await pendaftaranRepository.findByAnggotaId(anggota.anggota_id);
            if (pendaftaran && pendaftaran.status_pendaftaran === 'menunggu_pembayaran') {
              await pendaftaranRepository.update(pendaftaran, { status_pendaftaran: 'menunggu_verifikasi' });
            }
          }

          const user = await userRepository.findById(transaksi.user_id);
          const jenis = transaksi.tipe === 'simpanan_pokok' ? 'Simpanan Pokok' : 'Simpanan Wajib';

          await notifikasiRepository.create({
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
        const angsuran = await angsuranRepository.findByIdWithPinjaman(transaksi.angsuran_id);
        if (angsuran && angsuran.status !== 'lunas') {
          const totalDibayarSekarang = parseFloat(angsuran.jumlah_dibayar || 0) + parseFloat(transaksi.jumlah);
          const totalTagihan = parseFloat(angsuran.total_angsuran);

          let newStatus = 'sebagian';
          if (totalDibayarSekarang >= totalTagihan) {
            newStatus = 'lunas';
          }

          await angsuranRepository.update(angsuran, {
            jumlah_dibayar: totalDibayarSekarang,
            status: newStatus,
            tanggal_bayar: new Date()
          });

          const pinjaman = angsuran.pinjaman;
          if (pinjaman && newStatus === 'lunas') {
            const sisaBelumLunas = await Angsuran.count({
              where: {
                pinjaman_id: pinjaman.pinjaman_id,
                status: { [Op.ne]: 'lunas' }
              }
            });

            if (sisaBelumLunas === 0) {
              await pinjamanRepository.update(pinjaman, {
                status: 'selesai'
              });
            }
          }

          const user = await userRepository.findById(transaksi.user_id);
          await notifikasiRepository.create({
            user_id: transaksi.user_id,
            judul: `Pembayaran Angsuran Berhasil`,
            pesan: `Pembayaran angsuran ke-${angsuran.angsuran_ke} sebesar Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')} berhasil.`,
            tipe: 'pembayaran',
            link: `/pinjaman/${angsuran.pinjaman_id}`
          });

          if (user) {
            await sendNotificationEmail(
              user.email,
              `Pembayaran Angsuran Berhasil`,
              `<p>Pembayaran angsuran ke-${angsuran.angsuran_ke} sebesar <strong>Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')}</strong> telah berhasil.</p>`
            ).catch(e => console.log('Email failed (ignored)', e.message));
          }
        }
      }
    }
  }
}

module.exports = new PembayaranService();
