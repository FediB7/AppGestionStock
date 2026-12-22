const express = require("express");
const router = express.Router();
const movementController = require("./movement.controller");

// API de consultation uniquement : les mouvements sont créés par les opérations métier.
router.get("/product/:productId", movementController.getMovementsByProduct);
router.get("/", movementController.getAllMovements);
router.get("/:id", movementController.getMovementById);

module.exports = router;
