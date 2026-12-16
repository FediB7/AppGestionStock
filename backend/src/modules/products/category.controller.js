const categoryService = require("./category.service");
const asyncHandler = require("../../middlewares/asyncHandler");

// GET /api/categories
const getAllCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.getAllCategories();

  res.status(200).json({
    status: "success",
    results: categories.length,
    data: categories
  });
});

// GET /api/categories/:id
const getCategoryById = asyncHandler(async (req, res) => {
  const category = await categoryService.getCategoryById(req.params.id);

  res.status(200).json({
    status: "success",
    data: category
  });
});

// POST /api/categories
const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body);

  res.status(201).json({
    status: "success",
    message: "Catégorie créée avec succès.",
    data: category
  });
});

// PUT /api/categories/:id
const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(
    req.params.id,
    req.body
  );

  res.status(200).json({
    status: "success",
    message: "Catégorie modifiée avec succès.",
    data: category
  });
});

// DELETE /api/categories/:id
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.deleteCategory(req.params.id);

  res.status(200).json({
    status: "success",
    message: "Catégorie supprimée avec succès.",
    data: category
  });
});

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
};