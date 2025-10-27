'use strict';

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/hesabpay/success',
      handler: 'api::hesabpay.hesabpay.success',
      config: { auth: false }
    },
    {
      method: 'GET',
      path: '/hesabpay/failure',
      handler: 'api::hesabpay.hesabpay.failure',
      config: { auth: false }
    }
  ]
};
