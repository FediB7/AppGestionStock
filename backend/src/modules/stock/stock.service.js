
const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");

const VALID_MOVEMENT_TYPES = ["IN", "OUT"];

function validateMovementData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Le corps de la requête doit être un objet JSON.");
  }

  const { type, quantity, productId } = input;

  if (typeof productId !== "string" || !productId.trim()) {
    throw new ApiError(400, "L'identifiant du produit est obligatoire.");
  }

  if (
    typeof type !== "string" ||
    !VALID_MOVEMENT_TYPES.includes(type.trim().toUpperCase())
  ) {
    throw new ApiError(400, "Le type doit être IN ou OUT.");
  }

  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new ApiError(400, "La quantité doit être un entier strictement positif.");
  }

  const data = {
    productId: productId.trim(),
    type: type.trim().toUpperCase(),
    quantity
  };

  // Origine du mouvement
  if (input.source === undefined) {
    data.source = "MANUAL";
  } else if (
    typeof input.source !== "string" ||
    !input.source.trim()
  ) {
    throw new ApiError(400, "L'origine du mouvement est invalide.");
  } else {
    data.source = input.source.trim().toUpperCase();
  }

  // Motif facultatif
  if (input.reason !== undefined) {
    if (input.reason !== null && typeof input.reason !== "string") {
      throw new ApiError(400, "Le motif doit être une chaîne de caractères.");
    }

    data.reason = input.reason?.trim() || null;
  }

  // Référence facultative
  if (input.reference !== undefined) {
    if (input.reference !== null && typeof input.reference !== "string") {
      throw new ApiError(400, "La référence doit être une chaîne de caractères.");
    }

    data.reference = input.reference?.trim() || null;
  }

  // Facture facultative
  if (input.invoiceId !== undefined) {
    if (
      input.invoiceId !== null &&
      (typeof input.invoiceId !== "string" || !input.invoiceId.trim())
    ) {
      throw new ApiError(400, "L'identifiant de facture est invalide.");
    }

    data.invoiceId = input.invoiceId?.trim() || null;
  }

  return data;
}

/**
 * Enregistre un mouvement et met à jour le stock
 * dans une transaction SQLite unique.
 */
async function registerStockMovement(input) {
  const data = validateMovementData(input);

  try {
    return await prisma.$transaction(async (tx) => {
      // 1. Vérifier que le produit existe
      const product = await tx.product.findUnique({
        where: { id: data.productId },
        select: {
          id: true,
          name: true,
          reference: true,
          quantity: true
        }
      });

      if (!product) {
        throw new ApiError(404, "Produit introuvable.");
      }

      // 2. Vérifier le stock disponible pour une sortie
      if (data.type === "OUT" && product.quantity < data.quantity) {
        throw new ApiError(
          409,
          "Stock insuffisant pour effectuer cette sortie.",
          {
            availableQuantity: product.quantity,
            requestedQuantity: data.quantity
          }
        );
      }

      // 3. Mettre à jour la quantité de manière conditionnelle
      const stockUpdate = await tx.product.updateMany({
        where:
          data.type === "OUT"
            ? {
                id: data.productId,
                quantity: { gte: data.quantity }
              }
            : {
                id: data.productId
              },

        data: {
          quantity:
            data.type === "IN"
              ? { increment: data.quantity }
              : { decrement: data.quantity }
        }
      });

      if (stockUpdate.count !== 1) {
        const currentProduct = await tx.product.findUnique({
          where: { id: data.productId },
          select: { quantity: true }
        });

        if (!currentProduct) {
          throw new ApiError(404, "Produit introuvable.");
        }

        throw new ApiError(
          409,
          "Stock insuffisant ou modifié par une autre opération.",
          {
            availableQuantity: currentProduct.quantity,
            requestedQuantity: data.quantity
          }
        );
      }

      // 4. Créer le mouvement dans la même transaction
      const movement = await tx.stockMovement.create({
        data,
        include: {
          product: true,
          invoice: true
        }
      });

      // 5. Récupérer la nouvelle quantité
      const updatedProduct = await tx.product.findUnique({
        where: { id: data.productId }
      });

      // 6. Retourner les deux résultats
      return {
        movement,
        product: updatedProduct
      };
    });
  } catch (error) {
    // Les erreurs métier déclenchent également le rollback.
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.code === "P2003") {
      throw new ApiError(404, "La facture associée ou le produit est introuvable.");
    }

    throw error;
  }
}

// Récupérer les produits dont le stock est inférieur ou égal au seuil minimal
async function getLowStockProducts() {
  const products = await prisma.product.findMany({
    select: {
      id: true,
      reference: true,
      name: true,
      quantity: true,
      minQuantity: true,
      updatedAt: true,
      category: {
        select: {
          id: true,
          name: true
        }
      }
    },
    orderBy: {
      name: "asc"
    }
  });

  // Comparaison du stock disponible avec le seuil de chaque produit
  return products
    .filter((product) => product.quantity <= product.minQuantity)
    .map((product) => ({
      ...product,
      shortage: Math.max(0, product.minQuantity - product.quantity),
      status:
        product.quantity === 0
          ? "OUT_OF_STOCK"
          : product.quantity === product.minQuantity
          ? "AT_THRESHOLD"
          : "LOW_STOCK"
    }))
    .sort((a, b) => b.shortage - a.shortage);
}

module.exports = {
  registerStockMovement,
  getLowStockProducts
};
