const stockService = require("./stock.service");
const asyncHandler = require("../../middlewares/asyncHandler");

// GET /api/stock/low-stock
const getLowStockProducts = asyncHandler(async (req, res) => {
  const products = await stockService.getLowStockProducts();

  res.status(200).json({
    status: "success",
    results: products.length,
    data: products
  });
});

module.exports = {
  getLowStockProducts
};