
const express = require('express');
const cors = require('cors');
const customerRoutes = require('./modules/customers/customer.routes');
const supplierRoutes = require('./modules/suppliers/supplier.routes');
const debtRoutes = require('./modules/debts/debt.routes');
const paymentRoutes = require('./modules/payments/payment.routes');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    message: 'Gestion Stock Auto API fonctionne !',
    status: 'success'
  });
});

app.use('/api/customers', customerRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/debts', debtRoutes);
app.use('/api/payments', paymentRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
