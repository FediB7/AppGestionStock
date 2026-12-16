const productService = require("./product.service");
const asyncHandler = require("../../middlewares/asyncHandler");

// GET /api/products
const getAllProducts = asyncHandler(async (req, res) => {
  const products = await productService.getAllProducts();

  res.status(200).json({
    status: "success",
    results: products.length,
    data: products
  });
});

// GET /api/products/:id
const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.params.id);

  res.status(200).json({
    status: "success",
    data: product
  });
});

// POST /api/products
const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);

  res.status(201).json({
    status: "success",
    message: "Produit créé avec succès.",
    data: product
  });
});

// PUT /api/products/:id
const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(
    req.params.id,
    req.body
  );

  res.status(200).json({
    status: "success",
    message: "Produit modifié avec succès.",
    data: product
  });
});

// DELETE /api/products/:id
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await productService.deleteProduct(req.params.id);

  res.status(200).json({
    status: "success",
    message: "Produit supprimé avec succès.",
    data: product
  });
});

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
};