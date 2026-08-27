const { snap } = require('../config/midtrans');

const createTransaction = async (orderId, amount, itemDetails, customerDetails) => {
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
    const transaction = await snap.createTransaction(parameter);
    return {
      token: transaction.token,
      redirect_url: transaction.redirect_url
    };
  } catch (error) {
    console.error('Midtrans create transaction error:', error);
    throw error;
  }
};

const verifyNotification = async (notificationPayload) => {
  try {
    const statusResponse = await snap.transaction.notification(notificationPayload);
    return {
      orderId: statusResponse.order_id,
      transactionId: statusResponse.transaction_id,
      transactionStatus: statusResponse.transaction_status,
      fraudStatus: statusResponse.fraud_status,
      paymentType: statusResponse.payment_type,
      grossAmount: statusResponse.gross_amount
    };
  } catch (error) {
    console.error('Midtrans verify notification error:', error);
    throw error;
  }
};

module.exports = { createTransaction, verifyNotification };
