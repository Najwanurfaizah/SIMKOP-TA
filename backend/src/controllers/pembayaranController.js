const BaseController = require('./BaseController');
const { Transaksi } = require('../models');
const defaultMidtransAdapter = require('../adapters/midtransAdapter');
const defaultPembayaranHelper = require('../helpers/pembayaranHelper');

class PembayaranController extends BaseController {
  #midtransAdapter;
  #pembayaranHelper;

  constructor({
    midtransAdapter = defaultMidtransAdapter,
    pembayaranHelper = defaultPembayaranHelper
  } = {}) {
    super();
    this.#midtransAdapter = midtransAdapter;
    this.#pembayaranHelper = pembayaranHelper;

    this.handleNotification = this.handleNotification.bind(this);
    this.getStatus = this.getStatus.bind(this);
    this.syncStatus = this.syncStatus.bind(this);
    this.processPaymentStatus = this.processPaymentStatus.bind(this);
  }

  async processPaymentStatus(notification) {
    return this.#pembayaranHelper.processPaymentStatus(notification);
  }

  // Handle Midtrans webhook notification
  async handleNotification(req, res) {
    try {
      const notification = await this.#midtransAdapter.verifyNotification(req.body);
      await this.processPaymentStatus({
        order_id: notification.orderId || notification.order_id,
        transaction_id: notification.transactionId || notification.transaction_id,
        transaction_status: notification.transactionStatus || notification.transaction_status,
        payment_type: notification.paymentType || notification.payment_type,
        fraud_status: notification.fraudStatus || notification.fraud_status,
        status_code: notification.statusCode || notification.status_code,
        gross_amount: notification.grossAmount || notification.gross_amount
      });

      return this._sendSuccess(res, { message: 'OK' });
    } catch (error) {
      console.error('Webhook notification error:', error);
      return this._sendSuccess(res, { message: 'OK' }); // Always return 200 to Midtrans
    }
  }

  // Get payment status (with ownership & role check to prevent IDOR)
  async getStatus(req, res) {
    try {
      const transaksi = await Transaksi.findOne({
        where: { midtrans_order_id: req.params.orderId }
      });

      if (!transaksi) {
        return this._sendSuccess(res, { message: 'Transaksi tidak ditemukan.' }, 404);
      }

      const currentUserId = this._getCurrentUserId(req);
      const isPengurus = this._isPengurus(req);
      if (!isPengurus && transaksi.user_id !== currentUserId) {
        return this._sendSuccess(res, { message: 'Akses ditolak. Anda tidak berhak melihat transaksi ini.' }, 403);
      }

      let plain;
      if (typeof transaksi.toPublicJSON === 'function') {
        plain = transaksi.toPublicJSON(isPengurus);
      } else {
        plain = transaksi.toJSON();
        if (!isPengurus) delete plain.raw_response;
      }

      return this._sendSuccess(res, { transaksi: plain });
    } catch (error) {
      console.error('Get payment status error:', error);
      return this._sendError(res, error);
    }
  }

  // Manually sync transaction status from Midtrans (with ownership & role check)
  async syncStatus(req, res) {
    try {
      const { order_id } = req.body;
      if (!order_id) {
        return this._sendSuccess(res, { message: 'Order ID dibutuhkan.' }, 400);
      }

      const transaksi = await Transaksi.findOne({ where: { midtrans_order_id: order_id } });
      if (!transaksi) {
        return this._sendSuccess(res, { message: 'Transaksi tidak ditemukan.' }, 404);
      }

      const currentUserId = this._getCurrentUserId(req);
      const isPengurus = this._isPengurus(req);
      if (!isPengurus && transaksi.user_id !== currentUserId) {
        return this._sendSuccess(res, { message: 'Akses ditolak. Anda tidak berhak menyinkronkan transaksi ini.' }, 403);
      }

      try {
        const midtransStatus = await this.#midtransAdapter.getTransactionStatus(order_id);

        await this.processPaymentStatus({
          order_id: midtransStatus.order_id,
          transaction_id: midtransStatus.transaction_id,
          transaction_status: midtransStatus.transaction_status,
          payment_type: midtransStatus.payment_type,
          fraud_status: midtransStatus.fraud_status,
          status_code: midtransStatus.status_code,
          gross_amount: midtransStatus.gross_amount
        });

        return this._sendSuccess(res, { message: 'Sync successful' });
      } catch (midtransErr) {
        console.error('Midtrans sync error:', midtransErr);
        return this._sendSuccess(res, { message: 'Gagal mengecek status ke Midtrans' }, 500);
      }
    } catch (error) {
      console.error('Sync error:', error);
      return this._sendError(res, error, 'Terjadi kesalahan server saat sinkronisasi.');
    }
  }
}

const pembayaranController = new PembayaranController();
pembayaranController.PembayaranController = PembayaranController;

module.exports = pembayaranController;
