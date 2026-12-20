const { snap: defaultSnap, coreApi: defaultCoreApi } = require('../config/midtrans');

class MidtransAdapter {
  #snap;
  #coreApi;

  constructor({ snap = defaultSnap, coreApi = defaultCoreApi } = {}) {
    this.#snap = snap;
    this.#coreApi = coreApi;
  }

  async createTransaction(orderId, amount, itemDetails, customerDetails) {
    const parameter = {
      transaction_details: {
        order_id: orderId,
        gross_amount: amount
      },
      item_details: itemDetails,
      customer_details: customerDetails,
      callbacks: {
        finish: `${process.env.APP_URL}/pembayaran/selesai`
      }
    };

    try {
      const transaction = await this.#snap.createTransaction(parameter);
      return {
        token: transaction.token,
        redirect_url: transaction.redirect_url
      };
    } catch (error) {
      console.error('Midtrans create transaction error:', error);
      throw error;
    }
  }

  async verifyNotification(notificationPayload) {
    try {
      const statusResponse = await this.#snap.transaction.notification(notificationPayload);
      return {
        orderId: statusResponse.order_id,
        transactionId: statusResponse.transaction_id,
        transactionStatus: statusResponse.transaction_status,
        fraudStatus: statusResponse.fraud_status,
        paymentType: statusResponse.payment_type,
        grossAmount: statusResponse.gross_amount,
        statusCode: statusResponse.status_code
      };
    } catch (error) {
      console.error('Midtrans verify notification error:', error);
      throw error;
    }
  }

  async getTransactionStatus(orderId) {
    return this.#coreApi.transaction.status(orderId);
  }
}

const midtransAdapter = new MidtransAdapter();
midtransAdapter.MidtransAdapter = MidtransAdapter;

module.exports = midtransAdapter;
