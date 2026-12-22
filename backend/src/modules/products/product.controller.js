const productService = require("./product.service");
const asyncHandler = require("../../middlewares/asyncHandler");

const getAllProducts = asyncHandler(async (req, res) => {
  const products = await productService.getAllProducts();
  res.status(200).json({ status: "success", results: products.length, data: products });
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.params.id);
  res.status(200).json({ status: "success", data: product });
});

const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  res.status(201).json({
    status: "success",
    message: "Produit créé avec succès. Le stock initial a été enregistré dans les mouvements.",
    data: product
  });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  res.status(200).json({ status: "success", message: "Produit modifié avec succès.", data: product });
});

const sellProduct = asyncHandler(async (req, res) => {
  const result = await productService.sellProduct(req.params.id, req.body);
  res.status(201).json({
    status: "success",
    message: "Vente enregistrée et stock mis à jour.",
    data: result
  });
});

const sellCart = asyncHandler(async (req, res) => {
  const result = await productService.sellCart(req.body);
  res.status(201).json({
    status: "success",
    message: "Vente du panier enregistrée. Tous les mouvements ont été créés.",
    data: result
  });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await productService.deleteProduct(req.params.id);
  res.status(200).json({ status: "success", message: "Produit supprimé avec succès.", data: product });
});

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  sellProduct,
  sellCart,
  deleteProduct
};
