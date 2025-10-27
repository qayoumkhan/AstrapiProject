'use strict';

module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/hesabpay/initiate',
      handler: 'api::hesabpay.hesabpay.create',
      config: { auth: false }
    }
  ]
};
