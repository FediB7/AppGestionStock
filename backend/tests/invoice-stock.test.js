
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

// Toujours utiliser la base dédiée aux tests.
const testDatabasePath = path.join(__dirname, "..", "test-scrum35.db");

if (!fs.existsSync(testDatabasePath)) {
  throw new Error(
    "Base test-scrum35.db introuvable. Exécute d'abord les migrations de test."
  );
}

process.env.DATABASE_URL = "file:./test-scrum35.db";

// Ces modules sont chargés après la configuration de DATABASE_URL.
const prisma = require("../src/config/database");
const invoiceService = require("../src/modules/invoices/invoice.service");

describe("SCRUM-35 - Gestion du stock depuis les factures", () => {
  let category;
  let supplier;
  let product;
  let secondProduct;
  let suffix;

  const invoiceIds = [];
  const initialQuantity = 20;

  before(async () => {
    suffix = randomUUID();

    category = await prisma.category.create({
      data: {
        name: `SCRUM35-CAT-${suffix}`
      }
    });

    supplier = await prisma.supplier.create({
      data: {
        name: `SCRUM35-SUPPLIER-${suffix}`
      }
    });

    product = await prisma.product.create({
      data: {
        reference: `SCRUM35-PRODUCT-${suffix}`,
        name: `Produit test SCRUM35 ${suffix}`,
        purchasePrice: 10,
        sellingPrice: 15,
        quantity: initialQuantity,
        minQuantity: 5,
        categoryId: category.id
      }
    });
  });

  after(async () => {
    try {
      if (invoiceIds.length > 0) {
        await prisma.stockMovement.deleteMany({
          where: {
            invoiceId: { in: invoiceIds }
          }
        });

        await prisma.invoice.deleteMany({
          where: {
            id: { in: invoiceIds }
          }
        });
      }

      if (product) {
        await prisma.stockMovement.deleteMany({
          where: { productId: product.id }
        });

        await prisma.invoiceItem.deleteMany({
          where: { productId: product.id }
        });

        await prisma.product.delete({
          where: { id: product.id }
        });
      }

      if (secondProduct) {
        await prisma.stockMovement.deleteMany({
          where: { productId: secondProduct.id }
        });

        await prisma.invoiceItem.deleteMany({
          where: { productId: secondProduct.id }
        });

        await prisma.product.delete({
          where: { id: secondProduct.id }
        });
      }

      if (supplier) {
        await prisma.supplier.delete({
          where: { id: supplier.id }
        });
      }

      if (category) {
        await prisma.category.delete({
          where: { id: category.id }
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  async function getProductQuantity() {
    const currentProduct = await prisma.product.findUnique({
      where: { id: product.id },
      select: { quantity: true }
    });

    assert.ok(currentProduct, "Le produit de test doit exister.");

    return currentProduct.quantity;
  }

  async function createPurchaseInvoice(stockMode, quantity) {
    const invoice = await invoiceService.createInvoice({
      invoiceNumber: `SCRUM35-${stockMode}-${randomUUID()}`,
      type: "PURCHASE",
      source: "MANUAL",
      supplierId: supplier.id,
      stockMode,
      items: [
        {
          productId: product.id,
          quantity,
          unitPrice: 10
        }
      ]
    });

    invoiceIds.push(invoice.id);

    return invoice;
  }

  it("STOCK_LINKED : la création ne modifie pas le stock, mais la validation l'augmente une seule fois", async () => {
    const invoiceQuantity = 6;

    // 1. Créer la facture liée au stock.
    const invoice = await createPurchaseInvoice(
      "STOCK_LINKED",
      invoiceQuantity
    );

    assert.equal(invoice.stockMode, "STOCK_LINKED");
    assert.equal(invoice.stockAppliedAt, null);

    // La simple création ne doit rien modifier.
    assert.equal(await getProductQuantity(), initialQuantity);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    // 2. Valider explicitement le stock.
    const validatedInvoice =
      await invoiceService.applyStockToInvoice(invoice.id);

    assert.ok(validatedInvoice.stockAppliedAt);

    // 20 + 6 = 26.
    assert.equal(
      await getProductQuantity(),
      initialQuantity + invoiceQuantity
    );

    // 3. Vérifier le mouvement généré.
    const movements = await prisma.stockMovement.findMany({
      where: { invoiceId: invoice.id }
    });

    assert.equal(movements.length, 1);
    assert.equal(movements[0].type, "IN");
    assert.equal(movements[0].quantity, invoiceQuantity);
    assert.equal(movements[0].source, "INVOICE");

    // 4. La deuxième validation doit être refusée.
    await assert.rejects(
      () => invoiceService.applyStockToInvoice(invoice.id),
      /stock a deja ete applique/i
    );

    // Le stock et le nombre de mouvements doivent rester inchangés.
    assert.equal(
      await getProductQuantity(),
      initialQuantity + invoiceQuantity
    );

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      1
    );
  });

  it("STOCK_LINKED : une erreur sur la deuxième ligne annule toute la transaction", async () => {
    // Créer un deuxième produit.
    secondProduct = await prisma.product.create({
      data: {
        reference: `SCRUM35-ROLLBACK-${suffix}`,
        name: `Produit rollback ${suffix}`,
        purchasePrice: 8,
        sellingPrice: 12,
        quantity: 7,
        minQuantity: 2,
        categoryId: category.id
      }
    });

    const primaryQuantityBefore = await getProductQuantity();
    const secondQuantityBefore = secondProduct.quantity;

    // Créer une facture de deux lignes.
    const invoice = await invoiceService.createInvoice({
      invoiceNumber: `SCRUM35-ROLLBACK-${randomUUID()}`,
      type: "PURCHASE",
      supplierId: supplier.id,
      stockMode: "STOCK_LINKED",
      items: [
        {
          productId: product.id,
          quantity: 3,
          unitPrice: 10
        },
        {
          productId: secondProduct.id,
          quantity: 4,
          unitPrice: 8
        }
      ]
    });

    invoiceIds.push(invoice.id);

    // Vérifier qu'aucun stock n'a changé à la création.
    assert.equal(await getProductQuantity(), primaryQuantityBefore);

    // Créer un déclencheur SQLite qui provoque une erreur
    // à partir du deuxième mouvement de cette facture.
    const Database = require("better-sqlite3");
    const db = new Database(testDatabasePath);

    const triggerName = "scrum35_force_second_movement_failure";
    const safeInvoiceId = invoice.id.replace(/'/g, "''");

    try {
      db.exec(`
        CREATE TRIGGER "${triggerName}"
        BEFORE INSERT ON "StockMovement"
        WHEN NEW."invoiceId" = '${safeInvoiceId}'
        AND (
          SELECT COUNT(*)
          FROM "StockMovement"
          WHERE "invoiceId" = NEW."invoiceId"
        ) >= 1
        BEGIN
          SELECT RAISE(ABORT, 'SCRUM35 forced second movement failure');
        END;
      `);
    } finally {
      db.close();
    }

    try {
      // La validation doit échouer au deuxième mouvement.
      await assert.rejects(
        () => invoiceService.applyStockToInvoice(invoice.id)
      );
    } finally {
      // Toujours supprimer le déclencheur de test.
      const cleanupDb = new Database(testDatabasePath);

      try {
        cleanupDb.exec(
          `DROP TRIGGER IF EXISTS "${triggerName}";`
        );
      } finally {
        cleanupDb.close();
      }
    }

    // Le premier produit doit avoir conservé sa quantité initiale.
    assert.equal(await getProductQuantity(), primaryQuantityBefore);

    // Le deuxième produit doit également être inchangé.
    const secondProductAfter = await prisma.product.findUnique({
      where: { id: secondProduct.id },
      select: { quantity: true }
    });

    assert.equal(secondProductAfter.quantity, secondQuantityBefore);

    // Aucun mouvement ne doit avoir été conservé.
    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    // La date de validation doit également avoir été annulée.
    const invoiceAfter = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      select: { stockAppliedAt: true }
    });

    assert.equal(invoiceAfter.stockAppliedAt, null);
  });

  it("ARCHIVE_ONLY : l'archivage d'une facture ne modifie jamais le stock", async () => {
    const invoiceQuantity = 10;

    const quantityBefore = await getProductQuantity();

    // 1. Créer une facture archive-only.
    const invoice = await createPurchaseInvoice(
      "ARCHIVE_ONLY",
      invoiceQuantity
    );

    assert.equal(invoice.stockMode, "ARCHIVE_ONLY");
    assert.equal(invoice.stockAppliedAt, null);

    // La création ne doit rien modifier.
    assert.equal(await getProductQuantity(), quantityBefore);

    // 2. Tenter d'appliquer son stock : cela doit être refusé.
    await assert.rejects(
      () => invoiceService.applyStockToInvoice(invoice.id),
      /ARCHIVE_ONLY/i
    );

    assert.equal(await getProductQuantity(), quantityBefore);

    // 3. La facture est annulée, puis archivée.
    await invoiceService.updateInvoice(invoice.id, {
      status: "CANCELLED"
    });

    const archivedInvoice =
      await invoiceService.archiveInvoice(invoice.id);

    assert.ok(archivedInvoice.archivedAt);

    // 4. Vérifier l'absence totale d'effet sur le stock.
    assert.equal(await getProductQuantity(), quantityBefore);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    assert.equal(archivedInvoice.stockAppliedAt, null);
  });

  it("STOCK_LINKED : une facture ne peut pas etre convertie en vente", async () => {
    const quantityBefore = await getProductQuantity();

    const invoice = await createPurchaseInvoice(
      "STOCK_LINKED",
      2
    );

    await assert.rejects(
      () => invoiceService.updateInvoice(invoice.id, {
        type: "SALE"
      }),
      /STOCK_LINKED ne peut pas etre convertie/i
    );

    // La facture reste liée à un approvisionnement.
    const unchangedInvoice = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      select: { type: true, stockMode: true }
    });

    assert.equal(unchangedInvoice.type, "PURCHASE");
    assert.equal(unchangedInvoice.stockMode, "STOCK_LINKED");

    // Aucune modification du stock.
    assert.equal(await getProductQuantity(), quantityBefore);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );
  });

  it("SALE : le mode STOCK_LINKED est interdit", async () => {
    await assert.rejects(
      () =>
        invoiceService.createInvoice({
          invoiceNumber: `SCRUM35-SALE-${randomUUID()}`,
          type: "SALE",
          stockMode: "STOCK_LINKED",
          items: [
            {
              productId: product.id,
              quantity: 1,
              unitPrice: 15
            }
          ]
        }),
      /facture de vente ne peut pas utiliser le mode STOCK_LINKED/i
    );

    assert.equal(
      await getProductQuantity(),
      initialQuantity + 6
    );
  });
});
