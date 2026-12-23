
const prisma = require("../../config/database");

const TIME_ZONE = "Africa/Tunis";
const TUNISIA_UTC_OFFSET_MS = 60 * 60 * 1000;

// ============================================
// Dates tunisiennes
// ============================================

function tunisianDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return {
    year: Number(values.year),
    month: Number(values.month)
  };
}

// Convertit le premier jour du mois tunisien en date UTC.
// La Tunisie utilise UTC+1 toute l'année.
function tunisianMonthStartUtc(year, monthIndex) {
  return new Date(
    Date.UTC(year, monthIndex, 1) - TUNISIA_UTC_OFFSET_MS
  );
}

function getMonthRanges(now = new Date()) {
  const { year, month } = tunisianDateParts(now);

  const currentStart = tunisianMonthStartUtc(year, month - 1);
  const previousStart = tunisianMonthStartUtc(year, month - 2);

  return {
    currentStart,
    previousStart
  };
}

// ============================================
// Statistiques du dashboard
// ============================================

async function getDashboardStats() {
  const { currentStart, previousStart } = getMonthRanges();

  const [
    products,
    currentMonthProducts,
    previousMonthProducts
  ] = await Promise.all([
    prisma.product.findMany({
      select: {
        id: true,
        quantity: true,
        stockValueMillimes: true,
        averageCostMillimes: true,
        valuationStartedAt: true,
        createdAt: true
      }
    }),

    // Produits créés pendant le mois actuel.
    prisma.product.count({
      where: {
        createdAt: {
          gte: currentStart
        }
      }
    }),

    // Produits créés pendant le mois précédent.
    prisma.product.count({
      where: {
        createdAt: {
          gte: previousStart,
          lt: currentStart
        }
      }
    })
  ]);

  // ============================================
  // Valeur actuelle du stock
  // ============================================

  const stockValueMillimes = products.reduce(
    (total, product) => {
      const value = product.stockValueMillimes ?? 0;

      if (!Number.isSafeInteger(value) || value < 0) {
        throw new Error(
          `Valeur de stock invalide pour le produit ${product.id}.`
        );
      }

      return total + value;
    },
    0
  );

  if (!Number.isSafeInteger(stockValueMillimes)) {
    throw new Error(
      "La valeur totale du stock dépasse la limite numérique autorisée."
    );
  }

  // ============================================
  // Comparaison de la valeur du stock
  // ============================================

  // On compare uniquement les produits qui existaient
  // déjà au début du mois actuel.
  const productsExistingAtCutoff = products.filter(
    (product) => product.createdAt < currentStart
  );

  const productIds = productsExistingAtCutoff.map(
    (product) => product.id
  );

  // Une valorisation commencée après le début du mois
  // ne permet pas de reconstruire une valeur historique fiable.
  const uninitializedAtCutoff = productsExistingAtCutoff.some(
    (product) =>
      !product.valuationStartedAt ||
      product.valuationStartedAt > currentStart
  );

  let previousStockValueMillimes = null;
  let currentComparableStockValueMillimes = null;

  let stockValueComparisonAvailable = !uninitializedAtCutoff;

  if (stockValueComparisonAvailable) {
    // Valeur actuelle des seuls produits existant
    // au début du mois.
    currentComparableStockValueMillimes =
      productsExistingAtCutoff.reduce(
        (total, product) =>
          total + (product.stockValueMillimes ?? 0),
        0
      );

    if (
      !Number.isSafeInteger(currentComparableStockValueMillimes)
    ) {
      throw new Error(
        "La valeur comparable du stock dépasse la limite numérique autorisée."
      );
    }

    if (productIds.length > 0) {
      // Récupération des mouvements effectués depuis
      // le début du mois actuel.
      const movements = await prisma.stockMovement.findMany({
        where: {
          productId: {
            in: productIds
          },
          createdAt: {
            gte: currentStart
          }
        },
        select: {
          productId: true,
          stockValueBeforeMillimes: true,
          stockValueAfterMillimes: true
        }
      });

      // Les mouvements historiques sans snapshots
      // empêchent une comparaison fiable.
      const hasMissingSnapshots = movements.some(
        (movement) =>
          movement.stockValueBeforeMillimes === null ||
          movement.stockValueAfterMillimes === null
      );

      if (hasMissingSnapshots) {
        stockValueComparisonAvailable = false;
      } else {
        // Calcul des variations de valorisation par produit.
        const deltas = new Map();

        for (const movement of movements) {
          const delta =
            movement.stockValueAfterMillimes -
            movement.stockValueBeforeMillimes;

          const currentDelta =
            deltas.get(movement.productId) || 0;

          deltas.set(
            movement.productId,
            currentDelta + delta
          );
        }

        // Valeur estimée à la clôture du mois précédent.
        previousStockValueMillimes =
          productsExistingAtCutoff.reduce(
            (total, product) => {
              const productDelta =
                deltas.get(product.id) || 0;

              return (
                total +
                (product.stockValueMillimes ?? 0) -
                productDelta
              );
            },
            0
          );

        if (
          !Number.isSafeInteger(previousStockValueMillimes) ||
          previousStockValueMillimes < 0
        ) {
          stockValueComparisonAvailable = false;
          previousStockValueMillimes = null;
        }
      }
    } else {
      // Aucun produit n'existait au début du mois.
      previousStockValueMillimes = 0;
    }
  }

  // ============================================
  // Évolution de la valeur du stock
  // ============================================

  // Important : la comparaison utilise le même ensemble
  // de produits pour les deux périodes.
  // Les nouveaux produits du mois actuel sont exclus.
  const stockValueChangeMillimes =
    stockValueComparisonAvailable
      ? currentComparableStockValueMillimes -
        previousStockValueMillimes
      : null;

  const stockValueChangePercent =
    stockValueComparisonAvailable &&
    previousStockValueMillimes > 0
      ? Number(
          (
            (stockValueChangeMillimes /
              previousStockValueMillimes) *
            100
          ).toFixed(1)
        )
      : null;

  // ============================================
  // Évolution du nombre de produits
  // ============================================

  const productCountChange =
    currentMonthProducts - previousMonthProducts;

  const productCountChangePercent =
    previousMonthProducts > 0
      ? Number(
          (
            (productCountChange / previousMonthProducts) *
            100
          ).toFixed(1)
        )
      : null;

  // ============================================
  // Réponse API
  // ============================================

  return {
    stock: {
      valueMillimes: stockValueMillimes,
      previousMonthValueMillimes: previousStockValueMillimes,
      comparisonAvailable: stockValueComparisonAvailable,
      changeMillimes: stockValueChangeMillimes,
      changePercent: stockValueChangePercent
    },

    products: {
      createdThisMonth: currentMonthProducts,
      createdPreviousMonth: previousMonthProducts,
      change: productCountChange,
      changePercent: productCountChangePercent
    }
  };
}

module.exports = {
  getDashboardStats
};
