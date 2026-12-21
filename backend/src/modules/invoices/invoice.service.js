const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");
const stockService = require("../stock/stock.service");

const VALID_TYPES = ["PURCHASE", "SALE"];
const VALID_SOURCES = ["MANUAL", "SCAN", "IMPORT"];

const VALID_STOCK_MODES = [
  "STOCK_LINKED",
  "ARCHIVE_ONLY"
];

const VALID_STATUSES = [
  "DRAFT",
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELLED"
];

const CREATABLE_STATUSES = ["DRAFT", "UNPAID"];
const EDITABLE_STATUSES = ["DRAFT", "UNPAID", "CANCELLED"];

const invoiceListInclude = {
  supplier: true,
  customer: true,
  debt: {
    select: {
      id: true,
      status: true,
      remainingAmount: true
    }
  },
  _count: {
    select: {
      items: true,
      stockMovements: true
    }
  }
};

const invoiceDetailInclude = {
  supplier: true,
  customer: true,

  items: {
    include: {
      product: true
    },
    orderBy: {
      createdAt: "asc"
    }
  },

  debt: {
    include: {
      payments: {
        orderBy: {
          paymentDate: "desc"
        }
      }
    }
  },

  stockMovements: {
    include: {
      product: true
    },
    orderBy: {
      createdAt: "desc"
    }
  },

  // Documents associes a la facture
  documents: {
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      size: true,
      createdAt: true
    },
    orderBy: {
      createdAt: "desc"
    }
  }
};

// =====================================================
// COMMON VALIDATION HELPERS
// =====================================================

function assertObject(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Le corps de la requete doit etre un objet JSON.");
  }
}

function normalizeId(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `${field} est obligatoire.`);
  }

  return value.trim();
}

function normalizeNullableId(value, field) {
  if (value === null || value === undefined) {
    return null;
  }

  return normalizeId(value, field);
}

function validateEnum(value, allowedValues, field) {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} est invalide.`);
  }

  const normalized = value.trim().toUpperCase();

  if (!allowedValues.includes(normalized)) {
    throw new ApiError(
      400,
      `${field} doit etre parmi : ${allowedValues.join(", ")}.`
    );
  }

  return normalized;
}

function normalizeDate(value, field, nullable = false) {
  if (value === null && nullable) {
    return null;
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `${field} doit etre une date valide.`);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${field} doit etre une date valide.`);
  }

  return date;
}

// =====================================================
// MONEY CALCULATION - INTEGER MILLIMES (TND)
// =====================================================

// Le dinar tunisien est divise en 1 000 millimes.
// Les calculs sont donc effectues en millimes entiers (3 decimales).
const MAX_SAFE_MILLIMES = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Convertit un montant decimal en millimes entiers.
 *
 * Regle d'arrondi :
 * arrondi commercial au millime le plus proche,
 * avec les demi-millimes arrondis vers le haut.
 *
 * BigInt evite les erreurs d'accumulation des nombres flottants
 * pendant les calculs monetaires.
 */
function moneyToMillimes(value, field) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    throw new ApiError(
      400,
      `${field} doit etre un nombre positif ou egal a zero.`
    );
  }

  // Convertit le nombre en representation decimale canonique.
  // Cette approche gere aussi les valeurs en notation scientifique.
  const [mantissa, exponentText] = value.toString().toLowerCase().split("e");

  const exponent = exponentText === undefined
    ? 0
    : Number(exponentText);

  const [integerPart, fractionalPart = ""] = mantissa.split(".");
  const digits = `${integerPart}${fractionalPart}`;
  const amount = BigInt(digits || "0");

  // Conversion vers 3 decimales (millimes).
  const decimalPlaces = fractionalPart.length - exponent;
  const millimesPower = 3 - decimalPlaces;

  let millimes;

  if (millimesPower >= 0) {
    millimes = amount * (10n ** BigInt(millimesPower));
  } else {
    const divisor = 10n ** BigInt(-millimesPower);
    const quotient = amount / divisor;
    const remainder = amount % divisor;

    // Arrondi commercial : une demi-unite est arrondie vers le haut.
    millimes = quotient + (remainder * 2n >= divisor ? 1n : 0n);
  }

  if (millimes > MAX_SAFE_MILLIMES) {
    throw new ApiError(
      400,
      `${field} depasse le montant maximum autorise.`
    );
  }

  return millimes;
}

/**
 * Convertit les millimes entiers en montant decimal en dinars tunisiens.
 * La base de donnees stocke le montant dans un champ numerique.
 */
function millimesToMoney(millimes) {
  return Number(millimes) / 1000;
}

// =====================================================
// INVOICE ITEMS VALIDATION AND CALCULATION
// =====================================================

function validateInvoiceItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(
      400,
      "Une facture doit contenir au moins une ligne."
    );
  }

  if (items.length > 500) {
    throw new ApiError(
      400,
      "Une facture ne peut pas contenir plus de 500 lignes."
    );
  }

  const usedProductIds = new Set();
  let totalMillimes = 0n;

  const normalizedItems = items.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new ApiError(
        400,
        `La ligne ${index + 1} est invalide.`
      );
    }

    const productId = normalizeId(
      item.productId,
      `productId de la ligne ${index + 1}`
    );

    if (usedProductIds.has(productId)) {
      throw new ApiError(
        400,
        "Un produit ne peut apparaitre qu'une seule fois dans une facture."
      );
    }

    usedProductIds.add(productId);

    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new ApiError(
        400,
        `La quantite de la ligne ${index + 1} doit etre un entier positif.`
      );
    }

    // Le prix unitaire est normalise a 3 decimales (millimes).
    const unitPriceMillimes = moneyToMillimes(
      item.unitPrice,
      `unitPrice de la ligne ${index + 1}`
    );

    // Le sous-total est calcule en millimes entiers.
    const subtotalMillimes =
      unitPriceMillimes * BigInt(item.quantity);

    if (subtotalMillimes > MAX_SAFE_MILLIMES) {
      throw new ApiError(
        400,
        `Le montant de la ligne ${index + 1} est trop eleve.`
      );
    }

    totalMillimes += subtotalMillimes;

    if (totalMillimes > MAX_SAFE_MILLIMES) {
      throw new ApiError(
        400,
        "Le montant total de la facture est trop eleve."
      );
    }

    return {
      productId,
      quantity: item.quantity,
      unitPrice: millimesToMoney(unitPriceMillimes),
      subtotal: millimesToMoney(subtotalMillimes)
    };
  });

  return {
    items: normalizedItems,
    totalAmount: millimesToMoney(totalMillimes)
  };
}

// =====================================================
// PRODUCT VALIDATION
// =====================================================

async function ensureProductsExist(tx, items) {
  const productIds = items.map((item) => item.productId);

  const products = await tx.product.findMany({
    where: {
      id: {
        in: productIds
      }
    },
    select: {
      id: true
    }
  });

  if (products.length !== productIds.length) {
    const existingIds = new Set(products.map((product) => product.id));
    const missingIds = productIds.filter((id) => !existingIds.has(id));

    throw new ApiError(
      404,
      "Un ou plusieurs produits associes sont introuvables.",
      { missingProductIds: missingIds }
    );
  }
}

// =====================================================
// THIRD PARTY VALIDATION
// =====================================================

async function ensureInvoicePartyExists(
  tx,
  type,
  supplierId,
  customerId
) {
  if (type === "PURCHASE") {
    if (!supplierId || customerId !== null) {
      throw new ApiError(
        400,
        "Une facture d'achat doit avoir un fournisseur et aucun client."
      );
    }

    const supplier = await tx.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true }
    });

    if (!supplier) {
      throw new ApiError(404, "Le fournisseur associe est introuvable.");
    }

    return;
  }

  if (type === "SALE") {
    if (!customerId || supplierId !== null) {
      throw new ApiError(
        400,
        "Une facture de vente doit avoir un client et aucun fournisseur."
      );
    }

    const customer = await tx.customer.findUnique({
      where: { id: customerId },
      select: { id: true }
    });

    if (!customer) {
      throw new ApiError(404, "Le client associe est introuvable.");
    }

    return;
  }

  throw new ApiError(400, "Le type de facture est invalide.");
}

// =====================================================
// INPUT VALIDATION
// =====================================================

function validateCreateInput(input) {
  assertObject(input);

  const invoiceNumber = normalizeId(
    input.invoiceNumber,
    "Le numero de facture"
  );

  const type = validateEnum(input.type, VALID_TYPES, "Le type");

  const stockMode = input.stockMode === undefined
    ? "ARCHIVE_ONLY"
    : validateEnum(
        input.stockMode,
        VALID_STOCK_MODES,
        "Le mode de stock"
      );

  const source = input.source === undefined
    ? "MANUAL"
    : validateEnum(input.source, VALID_SOURCES, "La source");

  const status = input.status === undefined
    ? "UNPAID"
    : validateEnum(input.status, CREATABLE_STATUSES, "Le statut");

  const supplierId = normalizeNullableId(
    input.supplierId,
    "supplierId"
  );

  const customerId = normalizeNullableId(
    input.customerId,
    "customerId"
  );

  const data = {
    invoiceNumber,
    type,
    source,
    status,
    stockMode,
    supplierId,
    customerId
  };

  if (input.invoiceDate !== undefined) {
    data.invoiceDate = normalizeDate(
      input.invoiceDate,
      "invoiceDate"
    );
  }

  if (input.dueDate !== undefined) {
    data.dueDate = normalizeDate(
      input.dueDate,
      "dueDate",
      true
    );
  }

  if (input.notes !== undefined) {
    if (input.notes !== null && typeof input.notes !== "string") {
      throw new ApiError(
        400,
        "notes doit etre une chaine de caracteres."
      );
    }

    data.notes = input.notes === null
      ? null
      : input.notes.trim() || null;
  }

  const result = validateInvoiceItems(input.items);

  return {
    data,
    items: result.items,
    totalAmount: result.totalAmount
  };
}

// =====================================================
// FILTER VALIDATION
// =====================================================

function parseFilterDate(value, field, isEndDate = false) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `${field} est invalide.`);
  }

  const normalized = value.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(normalized);

  const date = new Date(
    dateOnly
      ? `${normalized}T00:00:00.000Z`
      : normalized
  );

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${field} est invalide.`);
  }

  if (dateOnly && date.toISOString().slice(0, 10) !== normalized) {
    throw new ApiError(400, `${field} est invalide.`);
  }

  if (dateOnly && isEndDate) {
    date.setUTCDate(date.getUTCDate() + 1);
    date.setUTCMilliseconds(date.getUTCMilliseconds() - 1);
  }

  return date;
}

function buildInvoiceFilters(query = {}) {
  assertObject(query);

  const where = {};

  const includeArchived = query.includeArchived;

  if (
    includeArchived !== undefined &&
    includeArchived !== "true" &&
    includeArchived !== "false"
  ) {
    throw new ApiError(
      400,
      "includeArchived doit etre true ou false."
    );
  }

  if (includeArchived !== "true") {
    where.archivedAt = null;
  }

  if (query.type !== undefined) {
    where.type = validateEnum(query.type, VALID_TYPES, "type");
  }

  if (query.source !== undefined) {
    where.source = validateEnum(query.source, VALID_SOURCES, "source");
  }

  if (query.status !== undefined) {
    where.status = validateEnum(query.status, VALID_STATUSES, "status");
  }

  if (query.startDate !== undefined || query.endDate !== undefined) {
    const dateFilter = {};

    if (query.startDate !== undefined) {
      dateFilter.gte = parseFilterDate(query.startDate, "startDate");
    }

    if (query.endDate !== undefined) {
      dateFilter.lte = parseFilterDate(query.endDate, "endDate", true);
    }

    if (
      dateFilter.gte &&
      dateFilter.lte &&
      dateFilter.gte > dateFilter.lte
    ) {
      throw new ApiError(
        400,
        "startDate doit etre anterieure ou egale a endDate."
      );
    }

    where.invoiceDate = dateFilter;
  }

  return where;
}

// =====================================================
// PRISMA ERROR HANDLING
// =====================================================

function handlePrismaError(error) {
  if (error instanceof ApiError) {
    throw error;
  }

  if (error.code === "P2002") {
    throw new ApiError(
      409,
      "Ce numero de facture existe deja pour ce client ou fournisseur."
    );
  }

  if (error.code === "P2003") {
    throw new ApiError(
      409,
      "Une relation associee a la facture est invalide."
    );
  }

  if (error.code === "P2025") {
    throw new ApiError(404, "Facture introuvable.");
  }

  throw error;
}

// =====================================================
// GET /api/invoices
// =====================================================

async function getAllInvoices(query) {
  const where = buildInvoiceFilters(query);

  return prisma.invoice.findMany({
    where,
    orderBy: [
      { invoiceDate: "desc" },
      { createdAt: "desc" }
    ],
    include: invoiceListInclude
  });
}

// =====================================================
// GET /api/invoices/:id
// =====================================================

async function getInvoiceById(id) {
  const invoiceId = normalizeId(id, "L'identifiant de facture");

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: invoiceDetailInclude
  });

  if (!invoice) {
    throw new ApiError(404, "Facture introuvable.");
  }

  return invoice;
}

// =====================================================
// POST /api/invoices
// =====================================================

async function createInvoice(input) {
  const { data, items, totalAmount } = validateCreateInput(input);

  try {
    return await prisma.$transaction(async (tx) => {
      await ensureInvoicePartyExists(
        tx,
        data.type,
        data.supplierId,
        data.customerId
      );

      await ensureProductsExist(tx, items);

      return tx.invoice.create({
        data: {
          ...data,
          totalAmount,
          paidAmount: 0,
          items: {
            create: items
          }
        },
        include: invoiceDetailInclude
      });
    });
  } catch (error) {
    handlePrismaError(error);
  }
}

// =====================================================
// PUT /api/invoices/:id
// =====================================================

async function updateInvoice(id, input) {
  const invoiceId = normalizeId(id, "L'identifiant de facture");
  assertObject(input);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          debt: {
            include: {
              payments: true
            }
          },
          stockMovements: {
            select: { id: true }
          }
        }
      });

      if (!existing) {
        throw new ApiError(404, "Facture introuvable.");
      }

      if (existing.archivedAt) {
        throw new ApiError(
          409,
          "Une facture archivee ne peut pas etre modifiee."
        );
      }

      const data = {};

      const nextType = input.type === undefined
        ? existing.type
        : validateEnum(input.type, VALID_TYPES, "type");

      if (
        nextType !== existing.type &&
        existing.stockMode === "STOCK_LINKED"
      ) {
        throw new ApiError(
          409,
          "Une facture STOCK_LINKED ne peut pas changer de type."
        );
      }

      const nextSupplierId = input.supplierId === undefined
        ? existing.supplierId
        : normalizeNullableId(input.supplierId, "supplierId");

      const nextCustomerId = input.customerId === undefined
        ? existing.customerId
        : normalizeNullableId(input.customerId, "customerId");

      if (input.invoiceNumber !== undefined) {
        data.invoiceNumber = normalizeId(
          input.invoiceNumber,
          "Le numero de facture"
        );
      }

      if (input.type !== undefined) {
        data.type = nextType;
      }

      if (input.supplierId !== undefined) {
        data.supplierId = nextSupplierId;
      }

      if (input.customerId !== undefined) {
        data.customerId = nextCustomerId;
      }

      if (input.source !== undefined) {
        data.source = validateEnum(
          input.source,
          VALID_SOURCES,
          "La source"
        );
      }

      if (input.invoiceDate !== undefined) {
        data.invoiceDate = normalizeDate(
          input.invoiceDate,
          "invoiceDate"
        );
      }

      if (input.dueDate !== undefined) {
        data.dueDate = normalizeDate(
          input.dueDate,
          "dueDate",
          true
        );
      }

      if (input.notes !== undefined) {
        if (input.notes !== null && typeof input.notes !== "string") {
          throw new ApiError(
            400,
            "notes doit etre une chaine de caracteres."
          );
        }

        data.notes = input.notes === null
          ? null
          : input.notes.trim() || null;
      }

      if (input.status !== undefined) {
        const status = validateEnum(
          input.status,
          EDITABLE_STATUSES,
          "status"
        );

        if (status === "CANCELLED") {
          if (
            existing.paidAmount > 0 ||
            existing.debt?.remainingAmount > 0 ||
            existing.debt?.payments.length > 0 ||
            existing.stockMovements.length > 0
          ) {
            throw new ApiError(
              409,
              "Cette facture ne peut pas etre annulee car elle comporte deja des paiements, une dette restante ou des mouvements de stock."
            );
          }
        }

        if (
          ["DRAFT", "UNPAID"].includes(status) &&
          existing.paidAmount > 0
        ) {
          throw new ApiError(
            409,
            "Le statut d'une facture deja payee ne peut pas etre modifie ainsi."
          );
        }

        data.status = status;
      }

      const hasNewItems = Object.hasOwn(input, "items");

      let normalizedItems = null;
      let newTotalAmount = null;

      if (hasNewItems) {
        const result = validateInvoiceItems(input.items);
        normalizedItems = result.items;
        newTotalAmount = result.totalAmount;
      }

      const partyChanged =
        nextType !== existing.type ||
        nextSupplierId !== existing.supplierId ||
        nextCustomerId !== existing.customerId;

      const financialHistoryExists =
        existing.paidAmount > 0 ||
        Boolean(existing.debt) ||
        existing.stockMovements.length > 0;

      if (
        financialHistoryExists &&
        (hasNewItems || partyChanged)
      ) {
        throw new ApiError(
          409,
          "Impossible de modifier les lignes ou le tiers d'une facture qui comporte deja des paiements, une dette associee ou des mouvements de stock."
        );
      }

      await ensureInvoicePartyExists(
        tx,
        nextType,
        nextSupplierId,
        nextCustomerId
      );

      if (hasNewItems) {
        await ensureProductsExist(tx, normalizedItems);
        data.totalAmount = newTotalAmount;
      }

      await tx.invoice.update({
        where: { id: invoiceId },
        data
      });

      if (hasNewItems) {
        await tx.invoiceItem.deleteMany({
          where: { invoiceId }
        });

        await tx.invoiceItem.createMany({
          data: normalizedItems.map((item) => ({
            ...item,
            invoiceId
          }))
        });
      }

      return tx.invoice.findUnique({
        where: { id: invoiceId },
        include: invoiceDetailInclude
      });
    });
  } catch (error) {
    handlePrismaError(error);
  }
}

// =====================================================
// POST /api/invoices/:id/validate-stock
// =====================================================

async function applyStockToInvoice(id) {
  const invoiceId = normalizeId(
    id,
    "L'identifiant de facture"
  );

  try {
    return await prisma.$transaction(async (tx) => {
      const validationDate = new Date();

      // 1. Réserver atomiquement la validation.
      // Une facture ne peut appliquer son stock qu'une seule fois.
      const claim = await tx.invoice.updateMany({
        where: {
          id: invoiceId,
          type: {
            in: ["PURCHASE", "SALE"]
          },
          stockMode: "STOCK_LINKED",
          stockAppliedAt: null,
          archivedAt: null,
          status: {
            notIn: ["DRAFT", "CANCELLED"]
          },
          stockMovements: {
            none: {}
          }
        },
        data: {
          stockAppliedAt: validationDate
        }
      });

      // 2. Identifier la raison d'un refus de réservation.
      if (claim.count !== 1) {
        const existing = await tx.invoice.findUnique({
          where: { id: invoiceId },
          include: {
            stockMovements: {
              select: { id: true }
            }
          }
        });

        if (!existing) {
          throw new ApiError(404, "Facture introuvable.");
        }

        if (existing.archivedAt) {
          throw new ApiError(
            409,
            "Une facture archivee ne peut pas etre validee pour le stock."
          );
        }

        if (!["PURCHASE", "SALE"].includes(existing.type)) {
          throw new ApiError(
            400,
            "Le type de facture ne permet pas une operation de stock."
          );
        }

        if (existing.stockMode !== "STOCK_LINKED") {
          throw new ApiError(
            409,
            "Cette facture est en mode ARCHIVE_ONLY et ne peut pas modifier le stock."
          );
        }

        if (
          existing.status === "DRAFT" ||
          existing.status === "CANCELLED"
        ) {
          throw new ApiError(
            409,
            "Une facture brouillon ou annulee ne peut pas etre validee pour le stock."
          );
        }

        if (
          existing.stockAppliedAt ||
          existing.stockMovements.length > 0
        ) {
          throw new ApiError(
            409,
            "Le stock a deja ete applique pour cette facture."
          );
        }

        throw new ApiError(
          409,
          "La facture a change d'etat. Veuillez reessayer."
        );
      }

      // 3. Récupérer la facture et ses lignes.
      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          items: true
        }
      });

      if (!invoice) {
        throw new ApiError(404, "Facture introuvable.");
      }

      if (invoice.items.length === 0) {
        throw new ApiError(
          400,
          "Impossible de valider une facture sans ligne."
        );
      }

      // 4. PURCHASE augmente le stock ; SALE le diminue.
      const movementType = invoice.type === "PURCHASE" ? "IN" : "OUT";
      const movementReason = invoice.type === "PURCHASE"
        ? "Approvisionnement depuis facture fournisseur"
        : "Vente depuis facture client";

      // 5. Tous les mouvements appartiennent à la même transaction.
      // Un stock insuffisant ou toute autre erreur annule l'ensemble.
      for (const item of invoice.items) {
        await stockService.registerStockMovementInTransaction(tx, {
          productId: item.productId,
          type: movementType,
          quantity: item.quantity,
          source: "INVOICE",
          reason: movementReason,
          reference: invoice.invoiceNumber,
          invoiceId: invoice.id
        });
      }

      // 6. Retourner la facture et ses mouvements.
      return tx.invoice.findUnique({
        where: { id: invoiceId },
        include: invoiceDetailInclude
      });
    });
  } catch (error) {
    handlePrismaError(error);
  }
}

// =====================================================
// PATCH /api/invoices/:id/archive
// =====================================================

async function archiveInvoice(id) {
  const invoiceId = normalizeId(id, "L'identifiant de facture");

  try {
    return await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          debt: true
        }
      });

      if (!invoice) {
        throw new ApiError(404, "Facture introuvable.");
      }

      if (invoice.archivedAt) {
        throw new ApiError(409, "Cette facture est deja archivee.");
      }

      if (!["PAID", "CANCELLED"].includes(invoice.status)) {
        throw new ApiError(
          409,
          "Seules les factures payees ou annulees peuvent etre archivees."
        );
      }

      if (
        invoice.status === "PAID" &&
        invoice.paidAmount < invoice.totalAmount
      ) {
        throw new ApiError(
          409,
          "Le montant paye ne couvre pas le montant total de la facture."
        );
      }

      if (invoice.debt && invoice.debt.remainingAmount > 0) {
        throw new ApiError(
          409,
          "Impossible d'archiver une facture qui possede encore une dette restante.",
          {
            remainingAmount: invoice.debt.remainingAmount
          }
        );
      }

      return tx.invoice.update({
        where: { id: invoiceId },
        data: {
          archivedAt: new Date()
        },
        include: invoiceDetailInclude
      });
    });
  } catch (error) {
    handlePrismaError(error);
  }
}

module.exports = {
  getAllInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  applyStockToInvoice,
  archiveInvoice
};
