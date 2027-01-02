const express = require('express');
const controller = require('./customer.controller');

const router = express.Router();

router.get('/', controller.list);
router.post('/', controller.create);
router.put('/:customerId', controller.update);
router.delete('/:customerId', controller.remove);
router.post('/:customerId/orders', controller.createOrder);
router.delete(
  '/:customerId/orders/:debtId/items/:productReference',
  controller.returnOrderItem,
);

module.exports = router;