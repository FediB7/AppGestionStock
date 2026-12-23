
const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");

const VALID_MOVEMENT_TYPES = ["IN", "OUT"];
const DEFAULT_MOVEMENT_SOURCE = "MANUAL";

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
    throw new ApiError(
      400,
      "La quantité doit être un entier strictement positif."
    );
  }

  if (
    input.source !== undefined &&
    typeof input.source !== "string"
  ) {
    throw new ApiError(400, "L'origine du mouvement doit être une chaîne.");
  }

  const data = {
    productId: productId.trim(),
    type: type.trim().toUpperCase(),
    quantity,
    source: input.source === undefined
      ? DEFAULT_MOVEMENT_SOURCE
      : input.source.trim().toUpperCase()
  };

  if (!data.source) {
    throw new ApiError(400, "L'origine du mouvement est invalide.");
  }

  if (
    input.reason !== undefined &&
    input.reason !== null &&
    typeof input.reason !== "string"
  ) {
    throw new ApiError(400, "Le motif doit être une chaîne de caractères.");
  }

  if (data.source === DEFAULT_MOVEMENT_SOURCE) {
    if (typeof input.reason !== "string" || !input.reason.trim()) {
      throw new ApiError(
        400,
        "Le motif est obligatoire pour un mouvement manuel."
      );
    }

    data.reason = input.reason.trim();
  } else {
    data.reason = typeof input.reason === "string"
      ? input.reason.trim() || null
      : null;
  }

  if (input.reference !== undefined) {
    if (
      input.reference !== null &&
      typeof input.reference !== "string"
    ) {
      throw new ApiError(
        400,
        "La référence doit être une chaîne de caractères."
      );
    }

    data.reference = input.reference?.trim() || null;
  }

  if (input.invoiceId !== undefined) {
    if (
      input.invoiceId !== null &&
      (typeof input.invoiceId !== "string" || !input.invoiceId.trim())
    ) {
      throw new ApiError(400, "L'identifiant de facture est invalide.");
    }

    data.invoiceId = input.invoiceId?.trim() || null;
  }

  // Coût d'acquisition en millimes : 1 DT = 1000 millimes.
  if (
    input.unitCostMillimes !== undefined &&
    input.unitCostMillimes !== null
  ) {
    if (
      !Number.isSafeInteger(input.unitCostMillimes) ||
      input.unitCostMillimes < 0
    ) {
      throw new ApiError(400, "Le coût unitaire en millimes est invalide.");
    }

    data.requestedUnitCostMillimes = input.unitCostMillimes;
  }

  return data;
}

async function registerStockMovementInTransaction(tx, input) {
  const data = validateMovementData(input);

  const product = await tx.product.findUnique({
    where: { id: data.productId },
    select: {
      id: true,
      name: true,
      reference: true,
      quantity: true,
      purchasePrice: true,
      stockValueMillimes: true,
      averageCostMillimes: true,
      valuationStartedAt: true
    }
  });

  if (!product) {
    throw new ApiError(404, "Produit introuvable.");
  }

  if (data.type === "OUT" && product.quantity < data.quantity) {
    throw new ApiError(409, "Stock insuffisant pour effectuer cette sortie.", {
      availableQuantity: product.quantity,
      requestedQuantity: data.quantity
    });
  }

  const stockValueBefore = product.stockValueMillimes;
  const currentAverageCost = product.averageCostMillimes;
  const catalogueCost = Math.round((product.purchasePrice || 0) * 1000);

  if (
    !Number.isSafeInteger(product.quantity) ||
    product.quantity < 0 ||
    !Number.isSafeInteger(stockValueBefore) ||
    stockValueBefore < 0 ||
    !Number.isSafeInteger(currentAverageCost) ||
    currentAverageCost < 0 ||
    !Number.isSafeInteger(catalogueCost) ||
    catalogueCost < 0
  ) {
    throw new ApiError(409, "La valorisation actuelle du stock est invalide.");
  }

  // Un stock positif doit toujours avoir une valeur comptable positive
  // ou un CUMP valide. Un coût nul est accepté pour les entrées,
  // mais une sortie exige une valorisation exploitable.
  if (product.quantity === 0 && stockValueBefore !== 0) {
    throw new ApiError(
      409,
      "Un stock nul ne peut pas posséder une valeur comptable positive."
    );
  }

  let unitCostMillimes;
  let newQuantity;
  let newStockValue;
  let newAverageCost;

  if (data.type === "IN") {
    // Entrée : calcul du coût moyen pondéré.
    unitCostMillimes =
      data.requestedUnitCostMillimes ??
      (currentAverageCost > 0 ? currentAverageCost : catalogueCost);

    newQuantity = product.quantity + data.quantity;

    if (!Number.isSafeInteger(newQuantity)) {
      throw new ApiError(400, "La quantité totale dépasse la limite autorisée.");
    }

    newStockValue =
      stockValueBefore + data.quantity * unitCostMillimes;

    if (!Number.isSafeInteger(newStockValue)) {
      throw new ApiError(
        400,
        "La valeur du stock dépasse la limite numérique autorisée."
      );
    }

    newAverageCost = newQuantity > 0
      ? Math.round(newStockValue / newQuantity)
      : 0;
  } else {
    // Sortie : répartition proportionnelle de la valeur comptable.
    if (
      product.quantity <= 0 ||
      currentAverageCost <= 0 ||
      stockValueBefore <= 0
    ) {
      throw new ApiError(
        409,
        "Impossible de valoriser une sortie sans coût moyen valide."
      );
    }

    newQuantity = product.quantity - data.quantity;

    // Lors d'une sortie totale, on consomme exactement la valeur restante.
    // Pour une sortie partielle, on répartit la valeur au prorata.
    const outgoingValue = newQuantity === 0
      ? stockValueBefore
      : Math.round(
          (stockValueBefore * data.quantity) / product.quantity
        );

    if (
      !Number.isSafeInteger(outgoingValue) ||
      outgoingValue < 0 ||
      outgoingValue > stockValueBefore
    ) {
      throw new ApiError(
        409,
        "La valeur de sortie dépasse la valeur du stock disponible."
      );
    }

    unitCostMillimes = Math.round(outgoingValue / data.quantity);
    newStockValue = stockValueBefore - outgoingValue;

    newAverageCost = newQuantity > 0
      ? Math.round(newStockValue / newQuantity)
      : 0;
  }

  if (
    !Number.isSafeInteger(newStockValue) ||
    !Number.isSafeInteger(newAverageCost) ||
    !Number.isSafeInteger(unitCostMillimes)
  ) {
    throw new ApiError(
      400,
      "La valorisation du stock dépasse la limite numérique autorisée."
    );
  }

  // Mise à jour optimiste : les anciennes valeurs sont incluses dans
  // le filtre pour empêcher l'écrasement d'une opération concurrente.
  const stockUpdate = await tx.product.updateMany({
    where: {
      id: data.productId,
      quantity: product.quantity,
      stockValueMillimes: stockValueBefore,
      averageCostMillimes: currentAverageCost
    },
    data: {
      quantity: newQuantity,
      stockValueMillimes: newStockValue,
      averageCostMillimes: newAverageCost,
      valuationStartedAt: product.valuationStartedAt || new Date()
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
      "Le stock a été modifié par une autre opération. Veuillez réessayer.",
      {
        availableQuantity: currentProduct.quantity,
        requestedQuantity: data.quantity
      }
    );
  }

  delete data.requestedUnitCostMillimes;

  const movement = await tx.stockMovement.create({
    data: {
      ...data,
      unitCostMillimes,
      stockValueBeforeMillimes: stockValueBefore,
      stockValueAfterMillimes: newStockValue
    },
    include: {
      product: true,
      invoice: true
    }
  });

  const updatedProduct = await tx.product.findUnique({
    where: { id: data.productId }
  });

  return {
    movement,
    product: updatedProduct
  };
}

async function registerStockMovement(input) {
  try {
    return await prisma.$transaction((tx) =>
      registerStockMovementInTransaction(tx, input)
    );
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error.code === "P2003") {
      throw new ApiError(
        404,
        "La facture associée ou le produit est introuvable."
      );
    }

    throw error;
  }
}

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

  return products
    .filter((product) => product.quantity <= product.minQuantity)
    .map((product) => ({
      ...product,
      shortage: Math.max(0, product.minQuantity - product.quantity),
      status: product.quantity === 0
        ? "OUT_OF_STOCK"
        : product.quantity === product.minQuantity
          ? "AT_THRESHOLD"
          : "LOW_STOCK"
    }))
    .sort((a, b) => b.shortage - a.shortage);
}

module.exports = {
  registerStockMovement,
  registerStockMovementInTransaction,
  getLowStockProducts
};
