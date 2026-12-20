const { Op } = require('sequelize');
const { Transaksi, Simpanan, Pendaftaran, Anggota, User, Notifikasi, sequelize } = require('../models');
const defaultEmailAdapter = require('../adapters/emailAdapter');
const defaultActivityLogHelper = require('./activityLogHelper');

class PembayaranHelper {
  #emailAdapter;
  #activityLogHelper;

  constructor({
    emailAdapter = defaultEmailAdapter,
    activityLogHelper = defaultActivityLogHelper
  } = {}) {
    this.#emailAdapter = emailAdapter;
    this.#activityLogHelper = activityLogHelper;
  }

  /**
   * Memproses perubahan status pembayaran dari webhook maupun sinkronisasi manual Midtrans.
   * Dipakai bersama oleh PembayaranController dan PendaftaranController tanpa saling bergantung antar-controller.
   */
  async processPaymentStatus(notification) {
    const {
      order_id: orderId,
      transaction_id: transactionId,
      transaction_status: transactionStatus,
      payment_type: paymentType,
      fraud_status: fraudStatus,
      status_code: statusCode,
      gross_amount: grossAmount
    } = notification;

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

    const transaksi = await Transaksi.findOne({ where: { midtrans_order_id: orderId } });
    if (!transaksi) {
      console.log('Transaction not found for order:', orderId);
      return;
    }

    // Nominal check: verify gross_amount against expected transaction amount
    if (grossAmount !== undefined && grossAmount !== null) {
      const expectedAmount = Math.round(parseFloat(transaksi.jumlah));
      const receivedAmount = Math.round(parseFloat(grossAmount));
      if (expectedAmount !== receivedAmount) {
        console.warn(`[Payment] Gross amount mismatch for order ${orderId}: expected ${expectedAmount}, got ${receivedAmount}`);
        return;
      }
    }

    // Idempotency check
    if (['settlement', 'deny', 'cancel', 'expire', 'failure'].includes(transaksi.status)) {
      console.log(`Transaction ${orderId} is already ${transaksi.status}, ignoring duplicate callback.`);
      return;
    }

    const dbTx = await sequelize.transaction();
    try {
      await transaksi.update({
        midtrans_transaction_id: transactionId,
        payment_type: paymentType,
        transaction_status: transactionStatus,
        fraud_status: fraudStatus,
        status_code: statusCode,
        status,
        paid_at: status === 'settlement' ? new Date() : null,
        raw_response: JSON.stringify(notification)
      }, { transaction: dbTx });

      if (status === 'settlement') {
        if (transaksi.tipe === 'simpanan_pokok' || transaksi.tipe === 'simpanan_wajib') {
          const simpanan = await Simpanan.findByPk(transaksi.simpanan_id, { transaction: dbTx });
          if (simpanan && simpanan.status !== 'lunas') {
            const paidAt = new Date();
            const paymentChannel = transaksi.payment_type
              ? ` (${String(transaksi.payment_type).replace(/_/g, ' ').toUpperCase()})`
              : '';
            await simpanan.update({
              status: 'lunas',
              tanggal_pembayaran: paidAt,
              keterangan: simpanan.keterangan || `Pembayaran Midtrans${paymentChannel}`
            }, { transaction: dbTx });

            if (transaksi.tipe === 'simpanan_pokok') {
              const totalTransaksi = Math.round(parseFloat(transaksi.jumlah || 0) * 100) / 100;
              const nominalPokok = Math.round(parseFloat(simpanan.jumlah || 0) * 100) / 100;
              const nominalWajibAwal = Math.round((totalTransaksi - nominalPokok) * 100) / 100;

              if (nominalWajibAwal > 0) {
                const currentPeriode = `${paidAt.getFullYear()}-${String(paidAt.getMonth() + 1).padStart(2, '0')}`;
                const pendingWajib = await Simpanan.findOne({
                  where: {
                    anggota_id: simpanan.anggota_id,
                    jenis: 'wajib',
                    status: { [Op.in]: ['pending', 'belum_bayar'] }
                  },
                  order: [['created_at', 'ASC']],
                  transaction: dbTx
                });

                if (pendingWajib) {
                  await pendingWajib.update({
                    status: 'lunas',
                    jumlah: parseFloat(pendingWajib.jumlah || 0) > 0 ? pendingWajib.jumlah : nominalWajibAwal,
                    periode: pendingWajib.periode || currentPeriode,
                    tanggal_pembayaran: paidAt,
                    keterangan: pendingWajib.keterangan || `Simpanan Wajib bulan pertama (pendaftaran)${paymentChannel}`
                  }, { transaction: dbTx });
                } else {
                  const existingLunasWajib = await Simpanan.findOne({
                    where: {
                      anggota_id: simpanan.anggota_id,
                      jenis: 'wajib',
                      periode: currentPeriode,
                      status: 'lunas'
                    },
                    transaction: dbTx
                  });

                  if (!existingLunasWajib) {
                    await Simpanan.create({
                      anggota_id: simpanan.anggota_id,
                      jenis: 'wajib',
                      jumlah: nominalWajibAwal,
                      periode: currentPeriode,
                      status: 'lunas',
                      tanggal_pembayaran: paidAt,
                      keterangan: `Simpanan Wajib bulan pertama (pendaftaran)${paymentChannel}`
                    }, { transaction: dbTx });
                  }
                }
              }

              const anggota = await Anggota.findByPk(simpanan.anggota_id, { transaction: dbTx });
              if (anggota) {
                const pendaftaran = await Pendaftaran.findOne({
                  where: { anggota_id: anggota.anggota_id },
                  transaction: dbTx
                });
                if (pendaftaran && pendaftaran.status_pendaftaran === 'menunggu_pembayaran') {
                  await pendaftaran.update({ status_pendaftaran: 'menunggu_verifikasi' }, { transaction: dbTx });
                }
              }
            }
          }
        }
      }

      await dbTx.commit();

      await this.#activityLogHelper.logActivity({
        userId: transaksi.user_id,
        activityType: status === 'settlement' ? 'PEMBAYARAN_SETTLEMENT' : 'PEMBAYARAN_STATUS_UPDATE',
        description: `Status transaksi ${orderId} (${transaksi.tipe}) diperbarui menjadi ${status} sebesar Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')}`,
        referenceType: 'transaksi',
        referenceId: transaksi.transaksi_id
      });
    } catch (error) {
      if (!dbTx.finished) await dbTx.rollback();
      throw error;
    }

    // Side-effects outside of DB transaction
    if (status === 'settlement') {
      if (transaksi.tipe === 'simpanan_pokok' || transaksi.tipe === 'simpanan_wajib') {
        const user = await User.findByPk(transaksi.user_id);
        const jenis = transaksi.tipe === 'simpanan_pokok'
          ? 'Pembayaran Awal Pendaftaran (Simpanan Pokok & Simpanan Wajib Bulan Pertama)'
          : 'Simpanan Wajib';

        await Notifikasi.create({
          user_id: transaksi.user_id,
          judul: `${jenis} Berhasil`,
          pesan: `${jenis} sebesar Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')} berhasil. Status pendaftaran kini menunggu verifikasi Bendahara.`,
          tipe: 'pembayaran',
          link: '/pendaftaran/status'
        }).catch(e => console.log('Notification create failed (ignored):', e.message));

        if (user?.email) {
          await this.#emailAdapter.sendNotificationEmail(
            user.email,
            `${jenis} Berhasil`,
            `<p>${jenis} sebesar <strong>Rp ${parseFloat(transaksi.jumlah).toLocaleString('id-ID')}</strong> telah berhasil diterima.</p><p>Status pendaftaran Anda saat ini menunggu verifikasi oleh Bendahara Koperasi.</p>`
          ).catch(e => console.log('Email failed (ignored):', e.message));
        }
      }
    }
  }
}

const pembayaranHelper = new PembayaranHelper();
pembayaranHelper.PembayaranHelper = PembayaranHelper;

module.exports = pembayaranHelper;
