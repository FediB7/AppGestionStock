const movementService = require("./movement.service");
const asyncHandler = require("../../middlewares/asyncHandler");

const getAllMovements = asyncHandler(async (req, res) => {
  const movements = await movementService.getAllMovements(req.query);
  res.status(200).json({ status: "success", results: movements.length, data: movements });
});

const getMovementById = asyncHandler(async (req, res) => {
  const movement = await movementService.getMovementById(req.params.id);
  res.status(200).json({ status: "success", data: movement });
});

const getMovementsByProduct = asyncHandler(async (req, res) => {
  const result = await movementService.getMovementsByProduct(req.params.productId, req.query);
  res.status(200).json({ status: "success", results: result.movements.length, data: result });
});

module.exports = {
  getAllMovements,
  getMovementById,
  getMovementsByProduct
};
