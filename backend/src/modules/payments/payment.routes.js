const express = require('express');
const controller = require('./payment.controller');

const router = express.Router();

router.post('/customers/:customerId/orders/:debtId', controller.createCustomerPayment);
router.post('/suppliers/invoices/:invoiceId', controller.createSupplierPayment);

module.exports = router;