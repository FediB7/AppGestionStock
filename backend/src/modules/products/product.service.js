
const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");

const productInclude = {
  category: true,
  _count: {
    select: {
      invoiceItems: true,
      movements: true
    }
  }
};

// Validation des données du produit
function validateProductData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Le corps de la requête doit être un objet JSON.");
  }

  const data = {};

  // Référence obligatoire
  if (typeof input.reference !== "string" || !input.reference.trim()) {
    throw new ApiError(400, "La référence du produit est obligatoire.");
  }

  data.reference = input.reference.trim();

  // Nom obligatoire
  if (typeof input.name !== "string" || !input.name.trim()) {
    throw new ApiError(400, "Le nom du produit est obligatoire.");
  }

  data.name = input.name.trim();

  // Validation des prix
  const priceFields = ["purchasePrice", "sellingPrice"];

  for (const field of priceFields) {
    const value = input[field];

    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      throw new ApiError(
        400,
        `${field} doit être un nombre positif ou égal à zéro.`
      );
    }

    data[field] = value;
  }

  // Quantité et seuil minimal
  const quantityFields = ["quantity", "minQuantity"];

  for (const field of quantityFields) {
    const value = input[field];

    if (!Number.isInteger(value) || value < 0) {
      throw new ApiError(
        400,
        `${field} doit être un entier positif ou égal à zéro.`
      );
    }

    data[field] = value;
  }

  // Catégorie obligatoire
  if (
    typeof input.categoryId !== "string" ||
    !input.categoryId.trim()
  ) {
    throw new ApiError(400, "La catégorie du produit est obligatoire.");
  }

  data.categoryId = input.categoryId.trim();

  // Champs facultatifs
  const optionalFields = [
    "description",
    "brand",
    "location",
    "image"
  ];

  for (const field of optionalFields) {
    if (Object.hasOwn(input, field)) {
      const value = input[field];

      if (value !== null && typeof value !== "string") {
        throw new ApiError(
          400,
          `${field} doit être une chaîne de caractères.`
        );
      }

      data[field] = value === null ? null : value.trim() || null;
    }
  }

  return data;
}

// Vérifier que la catégorie existe
async function ensureCategoryExists(categoryId) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId }
  });

  if (!category) {
    throw new ApiError(404, "La catégorie associée est introuvable.");
  }
}

// Gestion des erreurs Prisma
function handlePrismaError(error) {
  if (error.code === "P2002") {
    throw new ApiError(409, "Cette référence produit existe déjà.");
  }

  if (error.code === "P2003") {
    throw new ApiError(409, "Une relation associée empêche cette opération.");
  }

  throw error;
}

// GET /api/products
async function getAllProducts() {
  return prisma.product.findMany({
    orderBy: {
      createdAt: "desc"
    },
    include: productInclude
  });
}

// GET /api/products/:id
async function getProductById(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: productInclude
  });

  if (!product) {
    throw new ApiError(404, "Produit introuvable.");
  }

  return product;
}

// POST /api/products
async function createProduct(input) {
  const data = validateProductData(input);

  await ensureCategoryExists(data.categoryId);

  try {
    return await prisma.product.create({
      data,
      include: productInclude
    });
  } catch (error) {
    handlePrismaError(error);
  }
}

// PUT /api/products/:id
async function updateProduct(id, input) {
  const data = validateProductData(input);

  await ensureCategoryExists(data.categoryId);

  try {
    return await prisma.product.update({
      where: { id },
      data,
      include: productInclude
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw new ApiError(404, "Produit introuvable.");
    }

    handlePrismaError(error);
  }
}

// DELETE /api/products/:id
async function deleteProduct(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: productInclude
  });

  if (!product) {
    throw new ApiError(404, "Produit introuvable.");
  }

  const { invoiceItems, movements } = product._count;

  // Protéger les factures et l'historique des mouvements
  if (invoiceItems > 0 || movements > 0) {
    throw new ApiError(
      409,
      "Impossible de supprimer ce produit : il est référencé dans des factures ou des mouvements de stock.",
      {
        invoiceItemsCount: invoiceItems,
        movementsCount: movements
      }
    );
  }

  try {
    await prisma.product.delete({
      where: { id }
    });

    return {
      id: product.id,
      reference: product.reference,
      name: product.name
    };
  } catch (error) {
    if (error.code === "P2025") {
      throw new ApiError(404, "Produit introuvable.");
    }

    handlePrismaError(error);
  }
}

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
};
