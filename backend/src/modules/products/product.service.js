const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");
const { randomUUID } = require("node:crypto");
const stockService = require("../stock/stock.service");

const productInclude = {
  category: true,
  _count: {
    select: {
      invoiceItems: true,
      movements: true
    }
  }
};

function validateProductData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Le corps de la requête doit être un objet JSON.");
  }

  const data = {};

  if (typeof input.reference !== "string" || !input.reference.trim()) {
    throw new ApiError(400, "La référence du produit est obligatoire.");
  }
  data.reference = input.reference.trim();

  if (typeof input.name !== "string" || !input.name.trim()) {
    throw new ApiError(400, "Le nom du produit est obligatoire.");
  }
  data.name = input.name.trim();

  for (const field of ["purchasePrice", "sellingPrice"]) {
    const value = input[field];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new ApiError(400, `${field} doit être un nombre positif ou égal à zéro.`);
    }
    data[field] = value;
  }

  for (const field of ["quantity", "minQuantity"]) {
    const value = input[field];
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new ApiError(400, `${field} doit être un entier positif ou égal à zéro.`);
    }
    data[field] = value;
  }

  if (typeof input.categoryId !== "string" || !input.categoryId.trim()) {
    throw new ApiError(400, "La catégorie du produit est obligatoire.");
  }
  data.categoryId = input.categoryId.trim();

  for (const field of ["description", "brand", "location", "image"]) {
    if (Object.hasOwn(input, field)) {
      const value = input[field];
      if (value !== null && typeof value !== "string") {
        throw new ApiError(400, `${field} doit être une chaîne de caractères.`);
      }
      data[field] = value === null ? null : value.trim() || null;
    }
  }

  return data;
}

async function ensureCategoryExists(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    throw new ApiError(404, "La catégorie associée est introuvable.");
  }
}

function handlePrismaError(error) {
  if (error.code === "P2002") {
    throw new ApiError(409, "Cette référence produit existe déjà.");
  }
  if (error.code === "P2003") {
    throw new ApiError(409, "Une relation associée empêche cette opération.");
  }
  throw error;
}

async function getAllProducts() {
  return prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: productInclude
  });
}

async function getProductById(id) {
  if (typeof id !== "string" || !id.trim()) {
    throw new ApiError(400, "L'identifiant du produit est invalide.");
  }

  const product = await prisma.product.findUnique({
    where: { id: id.trim() },
    include: productInclude
  });

  if (!product) {
    throw new ApiError(404, "Produit introuvable.");
  }
  return product;
}

/**
 * Crée un produit et, si un stock initial est renseigné, génère une entrée IN.
 * La création du produit, la mise à jour de la quantité et le mouvement sont
 * exécutés dans une seule transaction : tout est annulé en cas d'erreur.
 */
async function createProduct(input) {
  const data = validateProductData(input);
  const initialQuantity = data.quantity;
  await ensureCategoryExists(data.categoryId);

  try {
    return await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: { ...data, quantity: 0 },
        select: { id: true, reference: true }
      });

      if (initialQuantity > 0) {
        await stockService.registerStockMovementInTransaction(tx, {
          productId: product.id,
          type: "IN",
          quantity: initialQuantity,
          source: "PRODUCT",
          reason: "Stock initial lors de la création du produit",
          reference: `INITIAL-${product.reference}`
        });
      }

      return tx.product.findUnique({
        where: { id: product.id },
        include: productInclude
      });
    });
  } catch (error) {
    handlePrismaError(error);
  }
}

/**
 * Modifie les informations du produit et ajuste éventuellement son stock.
 * Chaque différence de quantité génère un mouvement IN ou OUT.
 * La modification du produit et le mouvement sont atomiques.
 */
async function updateProduct(id, input) {
  const data = validateProductData(input);
  await ensureCategoryExists(data.categoryId);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        select: { id: true, quantity: true }
      });

      if (!existing) {
        throw new ApiError(404, "Produit introuvable.");
      }

      const quantityDifference = data.quantity - existing.quantity;

      if (quantityDifference !== 0) {
        await stockService.registerStockMovementInTransaction(tx, {
          productId: id,
          type: quantityDifference > 0 ? "IN" : "OUT",
          quantity: Math.abs(quantityDifference),
          source: "MANUAL",
          reason: "Ajustement manuel depuis la fiche produit"
        });
      }

      delete data.quantity;

      return await tx.product.update({
        where: { id },
        data,
        include: productInclude
      });
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (error.code === "P2025") {
      throw new ApiError(404, "Produit introuvable.");
    }

    handlePrismaError(error);
  }
}

/**
 * Enregistre une vente depuis le bouton de la fiche produit.
 * Le stock et le mouvement OUT sont modifiés dans la même transaction.
 */
async function sellProduct(id, input) {
  if (typeof id !== "string" || !id.trim()) {
    throw new ApiError(400, "L'identifiant du produit est invalide.");
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Le corps de la requête doit être un objet JSON.");
  }

  const quantity = input.quantity;
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new ApiError(400, "La quantité vendue doit être un entier strictement positif.");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: id.trim() },
        select: { id: true, name: true, quantity: true }
      });

      if (!product) {
        throw new ApiError(404, "Produit introuvable.");
      }

      return stockService.registerStockMovementInTransaction(tx, {
        productId: product.id,
        type: "OUT",
        quantity,
        source: "SALE",
        reason: "Vente en magasin"
      });
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    handlePrismaError(error);
  }
}

function validateCartItems(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Le corps de la requête doit être un objet JSON.");
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new ApiError(400, "Le panier doit contenir au moins un produit.");
  }

  const quantitiesByProduct = new Map();

  for (const [index, item] of input.items.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new ApiError(400, `La ligne ${index + 1} du panier est invalide.`);
    }

    if (typeof item.productId !== "string" || !item.productId.trim()) {
      throw new ApiError(400, `L'identifiant du produit de la ligne ${index + 1} est invalide.`);
    }

    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new ApiError(400, `La quantité de la ligne ${index + 1} doit être un entier strictement positif.`);
    }

    const productId = item.productId.trim();
    const quantity = (quantitiesByProduct.get(productId) || 0) + item.quantity;

    if (!Number.isSafeInteger(quantity)) {
      throw new ApiError(400, "La quantité totale d'un produit dépasse la limite autorisée.");
    }

    quantitiesByProduct.set(productId, quantity);
  }

  return Array.from(quantitiesByProduct, ([productId, quantity]) => ({
    productId,
    quantity
  }));
}

async function sellCart(input) {
  const items = validateCartItems(input);
  const saleReference = `CART-${randomUUID()}`;
  const totalUnits = items.reduce((total, item) => total + item.quantity, 0);

  try {
    return await prisma.$transaction(async (tx) => {
      const soldItems = [];

      for (const item of items) {
        const result = await stockService.registerStockMovementInTransaction(tx, {
          productId: item.productId,
          type: "OUT",
          quantity: item.quantity,
          source: "SALE",
          reason: "Vente groupée depuis le panier",
          reference: saleReference
        });

        soldItems.push(result);
      }

      return {
        saleReference,
        totalItems: soldItems.length,
        totalUnits,
        items: soldItems
      };
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    handlePrismaError(error);
  }
}
async function deleteProduct(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: productInclude
  });

  if (!product) {
    throw new ApiError(404, "Produit introuvable.");
  }

  const { invoiceItems, movements } = product._count;
  if (invoiceItems > 0 || movements > 0) {
    throw new ApiError(
      409,
      "Impossible de supprimer ce produit : il est référencé dans des factures ou des mouvements de stock.",
      { invoiceItemsCount: invoiceItems, movementsCount: movements }
    );
  }

  try {
    await prisma.product.delete({ where: { id } });
    return { id: product.id, reference: product.reference, name: product.name };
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
  sellProduct,
  sellCart,
  deleteProduct
};
