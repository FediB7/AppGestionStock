const paymentService = require('./payment.service');

function respond(action) {
  return async (req, res, next) => {
    try {
      res.json(await action(req));
    } catch (error) {
      if (error instanceof paymentService.PaymentServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      next(error);
    }
  };
}

exports.createCustomerPayment = respond((req) =>
  paymentService.createForCustomerOrder(
    req.params.customerId,
    req.params.debtId,
    req.body,
  ),
);
exports.createSupplierPayment = respond((req) =>
  paymentService.createForSupplierInvoice(req.params.invoiceId, req.body),
);