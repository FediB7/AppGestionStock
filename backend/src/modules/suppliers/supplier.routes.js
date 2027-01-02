const express = require('express');
const supplierController = require('./supplier.controller');
const paymentController = require('../payments/payment.controller');

const router = express.Router();

router.get('/debts', supplierController.listInvoices);
router.post('/debts', supplierController.createInvoice);
router.delete('/debts/:invoiceId', supplierController.removeInvoice);
router.post('/debts/:invoiceId/payments', paymentController.createSupplierPayment);

module.exports = router;