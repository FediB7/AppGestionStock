const supplierService = require('./supplier.service');

function respond(action) {
  return async (req, res, next) => {
    try {
      res.json(await action(req));
    } catch (error) {
      if (error instanceof supplierService.SupplierServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      if (error.code === 'P2002') {
        return res.status(409).json({ error: 'Cette facture existe déjà pour ce fournisseur.' });
      }
      next(error);
    }
  };
}

exports.listInvoices = respond(() => supplierService.listInvoices());
exports.createInvoice = respond((req) => supplierService.createInvoice(req.body));
exports.removeInvoice = respond((req) => supplierService.removeInvoice(req.params.invoiceId));