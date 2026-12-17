const movementService = require("./movement.service");
const asyncHandler = require("../../middlewares/asyncHandler");

// POST /api/movements/in
const registerEntry = asyncHandler(async (req, res) => {
  const result = await movementService.registerEntry(req.body);

  res.status(201).json({
    status: "success",
    message: "Entrée de stock enregistrée avec succès.",
    data: result
  });
});

// POST /api/movements/out
const registerExit = asyncHandler(async (req, res) => {
  const result = await movementService.registerExit(req.body);

  res.status(201).json({
    status: "success",
    message: "Sortie de stock enregistrée avec succès.",
    data: result
  });
});

// GET /api/movements
const getAllMovements = asyncHandler(async (req, res) => {
  const movements = await movementService.getAllMovements(req.query);

  res.status(200).json({
    status: "success",
    results: movements.length,
    data: movements
  });
});

// GET /api/movements/:id
const getMovementById = asyncHandler(async (req, res) => {
  const movement = await movementService.getMovementById(req.params.id);

  res.status(200).json({
    status: "success",
    data: movement
  });
});

// GET /api/movements/product/:productId
const getMovementsByProduct = asyncHandler(async (req, res) => {
  const result = await movementService.getMovementsByProduct(
    req.params.productId,
    req.query
  );

  res.status(200).json({
    status: "success",
    results: result.movements.length,
    data: result
  });
});

module.exports = {
  registerEntry,
  registerExit,
  getAllMovements,
  getMovementById,
  getMovementsByProduct
};