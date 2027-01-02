const customerService = require('./customer.service');

function respond(action) {
  return async (req, res, next) => {
    try {
      res.json(await action(req));
    } catch (error) {
      if (error instanceof customerService.CustomerServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      if (error.code === 'P2002') {
        return res.status(409).json({ error: 'Cette donnée existe déjà.' });
      }
      next(error);
    }
  };
}

exports.list = respond(() => customerService.list());
exports.create = respond((req) => customerService.create(req.body));
exports.update = respond((req) => customerService.update(req.params.customerId, req.body));
exports.remove = respond((req) => customerService.remove(req.params.customerId));
exports.createOrder = respond((req) =>
  customerService.createOrder(req.params.customerId, req.body),
);
exports.returnOrderItem = respond((req) =>
  customerService.returnOrderItem(
    req.params.customerId,
    req.params.debtId,
    req.params.productReference,
  ),
);