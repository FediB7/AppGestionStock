const prisma = require("../../config/database");
const stockService = require("../stock/stock.service");
const ApiError = require("../../shared/utils/ApiError");

// Enregistrer une entrée manuelle de stock
async function registerEntry(input) {
  return stockService.registerStockMovement({
    ...input,
    type: "IN",
    source: "MANUAL"
  });
}

// Enregistrer une sortie manuelle de stock
async function registerExit(input) {
  return stockService.registerStockMovement({
    ...input,
    type: "OUT",
    source: "MANUAL"
  });
}

// Valider et interpréter les dates des filtres
function parseDateFilter(value, fieldName, isEndDate = false) {
  if (value === undefined) {
    return null;
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `${fieldName} est invalide.`);
  }

  const normalized = value.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(normalized);
  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(
      400,
      `${fieldName} doit être une date ISO 8601 valide.`
    );
  }

  if (
    dateOnly &&
    date.toISOString().slice(0, 10) !== normalized
  ) {
    throw new ApiError(400, `${fieldName} est invalide.`);
  }

  // Une date de fin sans heure inclut toute la journée.
  if (dateOnly && isEndDate) {
    date.setUTCDate(date.getUTCDate() + 1);

    return {
      operator: "lt",
      date
    };
  }

  return {
    operator: isEndDate ? "lte" : "gte",
    date
  };
}

// Construire les filtres de recherche
function buildMovementFilters(filters = {}) {
  if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
    throw new ApiError(400, "Les filtres sont invalides.");
  }

  const where = {};

  if (filters.type !== undefined) {
    if (typeof filters.type !== "string") {
      throw new ApiError(400, "Le type doit être IN ou OUT.");
    }

    const type = filters.type.trim().toUpperCase();

    if (!["IN", "OUT"].includes(type)) {
      throw new ApiError(400, "Le type doit être IN ou OUT.");
    }

    where.type = type;
  }

  if (filters.productId !== undefined) {
    if (
      typeof filters.productId !== "string" ||
      !filters.productId.trim()
    ) {
      throw new ApiError(400, "L'identifiant du produit est invalide.");
    }

    where.productId = filters.productId.trim();
  }

  const start = parseDateFilter(filters.startDate, "startDate");
  const end = parseDateFilter(filters.endDate, "endDate", true);

  if (start && end) {
    const actualEnd = end.operator === "lt"
      ? new Date(end.date.getTime() - 1)
      : end.date;

    if (start.date > actualEnd) {
      throw new ApiError(
        400,
        "La date de début doit être antérieure ou égale à la date de fin."
      );
    }
  }

  const createdAt = {};

  if (start) {
    createdAt.gte = start.date;
  }

  if (end) {
    createdAt[end.operator] = end.date;
  }

  if (Object.keys(createdAt).length > 0) {
    where.createdAt = createdAt;
  }

  return where;
}

const movementInclude = {
  product: {
    select: {
      id: true,
      reference: true,
      name: true
    }
  },
  invoice: {
    select: {
      id: true,
      invoiceNumber: true,
      invoiceDate: true
    }
  }
};

// Consulter tous les mouvements avec filtres facultatifs
async function getAllMovements(filters = {}) {
  const where = buildMovementFilters(filters);

  const movements = await prisma.stockMovement.findMany({
    where,
    include: movementInclude,
    orderBy: [
      { createdAt: "desc" },
      { id: "desc" }
    ]
  });

  return movements;
}

// Consulter un mouvement par son identifiant
async function getMovementById(id) {
  if (typeof id !== "string" || !id.trim()) {
    throw new ApiError(400, "L'identifiant du mouvement est invalide.");
  }

  const movement = await prisma.stockMovement.findUnique({
    where: { id },
    include: movementInclude
  });

  if (!movement) {
    throw new ApiError(404, "Mouvement introuvable.");
  }

  return movement;
}

// Consulter les mouvements d'un produit
async function getMovementsByProduct(productId, filters = {}) {
  if (typeof productId !== "string" || !productId.trim()) {
    throw new ApiError(400, "L'identifiant du produit est obligatoire.");
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      reference: true,
      name: true
    }
  });

  if (!product) {
    throw new ApiError(404, "Produit introuvable.");
  }

  const movements = await getAllMovements({
    ...filters,
    productId
  });

  return {
    product,
    movements
  };
}

module.exports = {
  registerEntry,
  registerExit,
  getAllMovements,
  getMovementById,
  getMovementsByProduct
};
