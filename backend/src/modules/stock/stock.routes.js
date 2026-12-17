const express = require("express");
const router = express.Router();

const stockController = require("./stock.controller");

// GET /api/stock/low-stock
router.get("/low-stock", stockController.getLowStockProducts);

module.exports = router;