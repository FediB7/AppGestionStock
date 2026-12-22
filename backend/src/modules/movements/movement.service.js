const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");

function parseDateFilter(value, fieldName, isEndDate = false) {
  if (value === undefined) return null;
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `${fieldName} est invalide.`);
  }

  const normalized = value.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(normalized);
  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${fieldName} doit être une date ISO 8601 valide.`);
  }

  if (dateOnly && date.toISOString().slice(0, 10) !== normalized) {
    throw new ApiError(400, `${fieldName} est invalide.`);
  }

  if (dateOnly && isEndDate) {
    date.setUTCDate(date.getUTCDate() + 1);
    return { operator: "lt", date };
  }

  return { operator: isEndDate ? "lte" : "gte", date };
}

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
    if (typeof filters.productId !== "string" || !filters.productId.trim()) {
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
      throw new ApiError(400, "La date de début doit être antérieure ou égale à la date de fin.");
    }
  }

  const createdAt = {};
  if (start) createdAt.gte = start.date;
  if (end) createdAt[end.operator] = end.date;
  if (Object.keys(createdAt).length > 0) where.createdAt = createdAt;

  return where;
}

const movementInclude = {
  product: { select: { id: true, reference: true, name: true } },
  invoice: { select: { id: true, invoiceNumber: true, invoiceDate: true } }
};

async function getAllMovements(filters = {}) {
  return prisma.stockMovement.findMany({
    where: buildMovementFilters(filters),
    include: movementInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }]
  });
}

async function getMovementById(id) {
  if (typeof id !== "string" || !id.trim()) {
    throw new ApiError(400, "L'identifiant du mouvement est invalide.");
  }

  const movement = await prisma.stockMovement.findUnique({
    where: { id: id.trim() },
    include: movementInclude
  });
  if (!movement) throw new ApiError(404, "Mouvement introuvable.");
  return movement;
}

async function getMovementsByProduct(productId, filters = {}) {
  if (typeof productId !== "string" || !productId.trim()) {
    throw new ApiError(400, "L'identifiant du produit est obligatoire.");
  }

  const product = await prisma.product.findUnique({
    where: { id: productId.trim() },
    select: { id: true, reference: true, name: true }
  });
  if (!product) throw new ApiError(404, "Produit introuvable.");

  const movements = await getAllMovements({ ...filters, productId: product.id });
  return { product, movements };
}

module.exports = {
  getAllMovements,
  getMovementById,
  getMovementsByProduct
};
