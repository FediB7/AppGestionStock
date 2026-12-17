const express = require('express');
const cors = require('cors');

// Import des routes
const categoryRoutes = require('./modules/products/category.routes');
const productRoutes = require('./modules/products/product.routes');
const movementRoutes = require('./modules/movements/movement.routes');
const stockRoutes = require('./modules/stock/stock.routes');

// Import des middlewares
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Route principale
app.get('/', (req, res) => {
  res.json({
    message: 'Gestion Stock Auto API fonctionne !',
    status: 'success'
  });
});

// API CRUD des catégories
app.use('/api/categories', categoryRoutes);

// API CRUD des produits
app.use('/api/products', productRoutes);

// API entrées, sorties et historique des mouvements
app.use('/api/movements', movementRoutes);

// Gestion centralisée des erreurs
app.use(errorHandler);

// API des alertes et opérations de stock
app.use('/api/stock', stockRoutes);

module.exports = app;