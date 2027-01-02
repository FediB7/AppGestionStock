
const express = require("express");
const cors = require("cors");

// Import des routes - Gestion du catalogue et du stock
const categoryRoutes = require("./modules/products/category.routes");
const productRoutes = require("./modules/products/product.routes");
const movementRoutes = require("./modules/movements/movement.routes");
const stockRoutes = require("./modules/stock/stock.routes");
const invoiceRoutes = require("./modules/invoices/invoice.routes");
const dashboardRoutes = require("./modules/dashboard/dashboard.routes");

// Import des routes - Gestion commerciale
const customerRoutes = require("./modules/customers/customer.routes");
const supplierRoutes = require("./modules/suppliers/supplier.routes");
const debtRoutes = require("./modules/debts/debt.routes");
const paymentRoutes = require("./modules/payments/payment.routes");

// Import des middlewares
const notFound = require("./middlewares/notFound");
const errorHandler = require("./middlewares/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());

// Route principale
app.get("/", (req, res) => {
  res.json({
    message: "Gestion Stock Auto API fonctionne !",
    status: "success",
  });
});

// API des catégories
app.use("/api/categories", categoryRoutes);

// API des produits
app.use("/api/products", productRoutes);

// API des mouvements de stock
app.use("/api/movements", movementRoutes);

// API de gestion du stock
app.use("/api/stock", stockRoutes);

// API de gestion des factures
app.use("/api/invoices", invoiceRoutes);

// API Dashboard
app.use("/api/dashboard", dashboardRoutes);

// API de gestion commerciale
app.use("/api/customers", customerRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/debts", debtRoutes);
app.use("/api/payments", paymentRoutes);

// Les middlewares de gestion des erreurs doivent être les derniers.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
