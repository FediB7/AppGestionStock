
const express = require("express");
const cors = require("cors");

// Import des routes
const categoryRoutes = require("./modules/products/category.routes");
const productRoutes = require("./modules/products/product.routes");
const movementRoutes = require("./modules/movements/movement.routes");
const stockRoutes = require("./modules/stock/stock.routes");
const invoiceRoutes = require("./modules/invoices/invoice.routes");
const dashboardRoutes = require("./modules/dashboard/dashboard.routes");

// Import des middlewares
const errorHandler = require("./middlewares/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());

// Route principale
app.get("/", (req, res) => {
  res.json({
    message: "Gestion Stock Auto API fonctionne !",
    status: "success"
  });
});

// API des categories
app.use("/api/categories", categoryRoutes);

// API des produits
app.use("/api/products", productRoutes);

// API des mouvements de stock
app.use("/api/movements", movementRoutes);

// API de gestion du stock
app.use("/api/stock", stockRoutes);

// API de gestion des factures
app.use("/api/invoices", invoiceRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Le gestionnaire d'erreurs doit toujours etre le dernier middleware.
app.use(errorHandler);

module.exports = app;
