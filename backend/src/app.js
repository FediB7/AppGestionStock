const express = require('express');
const cors = require('cors');

// Import des routes et middlewares
const categoryRoutes = require('./modules/products/category.routes');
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

// Middleware de gestion des erreurs (toujours après les routes)
app.use(errorHandler);

module.exports = app;