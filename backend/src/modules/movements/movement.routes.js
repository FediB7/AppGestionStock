const express = require("express");
const router = express.Router();

const movementController = require("./movement.controller");

// Enregistrer une entrée
router.post("/in", movementController.registerEntry);

// Enregistrer une sortie
router.post("/out", movementController.registerExit);

// Historique d'un produit
router.get("/product/:productId", movementController.getMovementsByProduct);

// Consulter tous les mouvements avec filtres
router.get("/", movementController.getAllMovements);

// Consulter un mouvement par ID
router.get("/:id", movementController.getMovementById);

module.exports = router;