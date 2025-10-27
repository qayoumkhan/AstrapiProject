'use strict';
const axios = require('axios');

module.exports = {
  // 🔹 Step 1: Create payment session
  async create(ctx) {
    try {
      const { orderId, amount, description, customerEmail } = ctx.request.body;

      const redirectSuccessUrl = `${process.env.HESABPAY_REDIRECT_SUCCESS}?orderId=${encodeURIComponent(orderId)}&`;
      const redirectFailureUrl = `${process.env.HESABPAY_REDIRECT_FAILURE}?orderId=${encodeURIComponent(orderId)}&`;

      const payload = {
        email: customerEmail || 'test@example.com',
        items: [
          {
            id: orderId,
            name: description || 'Book Purchase',
            price: amount
          }
        ],
        redirect_success_url: redirectSuccessUrl,
        redirect_failure_url: redirectFailureUrl
      };

      // Send request to HesabPay Sandbox
      const response = await axios.post(
        `${process.env.HESABPAY_BASE_URL}/payment/create-session`,
        payload,
        {
          headers: {
            Authorization: `API-KEY ${process.env.HESABPAY_API_KEY}`,
            'Content-Type': 'application/json',
            Accept: 'application/json'
          }
        }
      );

      const paymentUrl = response.data?.payment_url || response.data?.redirect_url;
      const transactionId = response.data?.transaction_id || null;

      // Save payment record
      await strapi.db.query('api::hesabpay.hesabpay').create({
        data: {
          order_id: orderId,
          amount,
          description,
          customer_email: customerEmail,
          transaction_id: transactionId,
          status: 'INITIATED'
        }
      });

      ctx.body = {
        success: true,
        payment_url: paymentUrl,
        transaction_id: transactionId,
        data: response.data
      };
    } catch (error) {
      console.error('❌ HesabPay Error:', error.response?.data || error.message);
      ctx.body = {
        success: false,
        message: 'Payment initiation failed',
        error: error.response?.data || error.message
      };
    }
  },

  // 🔹 Step 2: Handle success redirect
  async success(ctx) {
    try {
      // ✅ Handle both ?data= and malformed ?data issue
      let { data: rawData, orderId } = ctx.query;

      // HesabPay sometimes sends "?orderId=...??data=" (malformed)
      // This fixes it automatically:
      if (!rawData && ctx.request.url.includes('?data=')) {
        const urlParts = ctx.request.url.split('?data=');
        rawData = decodeURIComponent(urlParts[1]);
      }

      if (!rawData || !orderId) {
        return (ctx.body = { success: false, message: 'No data or orderId provided' });
      }

      const parsed = JSON.parse(rawData);
      const transaction_id = parsed.transaction_id;
      const successStatus = parsed.success ? 'SUCCESS' : 'FAILED';

      if (!transaction_id) {
        return (ctx.body = { success: false, message: 'No transaction ID in data' });
      }

      // ✅ Update record by order_id
      await strapi.db.query('api::hesabpay.hesabpay').update({
        where: { order_id: orderId },
        data: {
          transaction_id,
          status: successStatus
        }
      });

      ctx.body = { success: true, message: 'Payment successful', transaction_id };
    } catch (err) {
      console.error('❌ Success callback error:', err);
      ctx.body = { success: false, message: 'Error updating payment' };
    }
  },

  // 🔹 Step 3: Handle failure redirect
  async failure(ctx) {
    try {
      let { data: rawData, orderId } = ctx.query;

      if (!rawData && ctx.request.url.includes('?data=')) {
        const urlParts = ctx.request.url.split('?data=');
        rawData = decodeURIComponent(urlParts[1]);
      }

      if (!rawData || !orderId) {
        return (ctx.body = { success: false, message: 'No data or orderId provided' });
      }

      const parsed = JSON.parse(rawData);
      const transaction_id = parsed.transaction_id || null;

      await strapi.db.query('api::hesabpay.hesabpay').update({
        where: { order_id: orderId },
        data: {
          transaction_id,
          status: 'FAILED'
        }
      });

      ctx.body = { success: false, message: 'Payment failed', transaction_id };
    } catch (err) {
      console.error('❌ Failure callback error:', err);
      ctx.body = { success: false, message: 'Error updating payment' };
    }
  }
};
