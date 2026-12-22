const express = require("express");
const router = express.Router();
const productController = require("./product.controller");

router.get("/", productController.getAllProducts);
router.post("/", productController.createProduct);

// Vente de plusieurs produits : toutes les lignes sont traitées dans une transaction.
router.post("/cart/sell", productController.sellCart);

// Vente directe d'un seul produit depuis le catalogue.
router.post("/:id/sell", productController.sellProduct);
router.get("/:id", productController.getProductById);
router.put("/:id", productController.updateProduct);
router.delete("/:id", productController.deleteProduct);

module.exports = router;
