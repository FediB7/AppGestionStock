const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

// Les tests utilisent exclusivement la base dédiée.
const testDatabasePath = path.join(__dirname, "..", "test-scrum35.db");

if (!fs.existsSync(testDatabasePath)) {
  throw new Error(
    "Base test-scrum35.db introuvable. Exécute d'abord les migrations de test."
  );
}

process.env.DATABASE_URL = "file:./test-scrum35.db";

// Charger Prisma après avoir défini DATABASE_URL.
const prisma = require("../src/config/database");
const invoiceService = require("../src/modules/invoices/invoice.service");

describe("SCRUM-35 - Gestion du stock depuis les factures", () => {
  let category;
  let supplier;
  let customer;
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

    customer = await prisma.customer.create({
      data: {
        name: `SCRUM35-CUSTOMER-${suffix}`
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

      if (customer) {
        await prisma.customer.delete({
          where: { id: customer.id }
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

  it("PURCHASE STOCK_LINKED : la création ne modifie pas le stock et la validation l'augmente une seule fois", async () => {
    const invoiceQuantity = 6;

    const invoice = await createPurchaseInvoice(
      "STOCK_LINKED",
      invoiceQuantity
    );

    assert.equal(invoice.stockMode, "STOCK_LINKED");
    assert.equal(invoice.stockAppliedAt, null);
    assert.equal(await getProductQuantity(), initialQuantity);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    const validatedInvoice =
      await invoiceService.applyStockToInvoice(invoice.id);

    assert.ok(validatedInvoice.stockAppliedAt);
    assert.equal(
      await getProductQuantity(),
      initialQuantity + invoiceQuantity
    );

    const movements = await prisma.stockMovement.findMany({
      where: { invoiceId: invoice.id }
    });

    assert.equal(movements.length, 1);
    assert.equal(movements[0].type, "IN");
    assert.equal(movements[0].quantity, invoiceQuantity);
    assert.equal(movements[0].source, "INVOICE");

    await assert.rejects(
      () => invoiceService.applyStockToInvoice(invoice.id),
      /stock a deja ete applique/i
    );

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

  it("PURCHASE STOCK_LINKED : une erreur sur la deuxième ligne annule toute la transaction", async () => {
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

    assert.equal(await getProductQuantity(), primaryQuantityBefore);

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
      await assert.rejects(
        () => invoiceService.applyStockToInvoice(invoice.id)
      );
    } finally {
      const cleanupDb = new Database(testDatabasePath);

      try {
        cleanupDb.exec(
          `DROP TRIGGER IF EXISTS "${triggerName}";`
        );
      } finally {
        cleanupDb.close();
      }
    }

    assert.equal(await getProductQuantity(), primaryQuantityBefore);

    const secondProductAfter = await prisma.product.findUnique({
      where: { id: secondProduct.id },
      select: { quantity: true }
    });

    assert.equal(secondProductAfter.quantity, secondQuantityBefore);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    const invoiceAfter = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      select: { stockAppliedAt: true }
    });

    assert.equal(invoiceAfter.stockAppliedAt, null);
  });

  it("ARCHIVE_ONLY : une facture fournisseur ne modifie jamais le stock", async () => {
    const invoiceQuantity = 10;
    const quantityBefore = await getProductQuantity();

    const invoice = await createPurchaseInvoice(
      "ARCHIVE_ONLY",
      invoiceQuantity
    );

    assert.equal(invoice.stockMode, "ARCHIVE_ONLY");
    assert.equal(invoice.stockAppliedAt, null);
    assert.equal(await getProductQuantity(), quantityBefore);

    await assert.rejects(
      () => invoiceService.applyStockToInvoice(invoice.id),
      /ARCHIVE_ONLY/i
    );

    assert.equal(await getProductQuantity(), quantityBefore);

    await invoiceService.updateInvoice(invoice.id, {
      status: "CANCELLED"
    });

    const archivedInvoice =
      await invoiceService.archiveInvoice(invoice.id);

    assert.ok(archivedInvoice.archivedAt);
    assert.equal(await getProductQuantity(), quantityBefore);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    assert.equal(archivedInvoice.stockAppliedAt, null);
  });

  it("STOCK_LINKED : une facture ne peut pas changer de type", async () => {
    const quantityBefore = await getProductQuantity();
    const invoice = await createPurchaseInvoice("STOCK_LINKED", 2);

    await assert.rejects(
      () => invoiceService.updateInvoice(invoice.id, {
        type: "SALE"
      }),
      /STOCK_LINKED ne peut pas changer de type/i
    );

    const unchangedInvoice = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      select: { type: true, stockMode: true }
    });

    assert.equal(unchangedInvoice.type, "PURCHASE");
    assert.equal(unchangedInvoice.stockMode, "STOCK_LINKED");
    assert.equal(await getProductQuantity(), quantityBefore);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );
  });

  it("SALE STOCK_LINKED : la validation diminue le stock une seule fois", async () => {
    const invoiceQuantity = 4;
    const quantityBefore = await getProductQuantity();

    const invoice = await invoiceService.createInvoice({
      invoiceNumber: `SCRUM35-SALE-${randomUUID()}`,
      type: "SALE",
      source: "MANUAL",
      status: "UNPAID",
      customerId: customer.id,
      stockMode: "STOCK_LINKED",
      items: [
        {
          productId: product.id,
          quantity: invoiceQuantity,
          unitPrice: 15
        }
      ]
    });

    invoiceIds.push(invoice.id);

    assert.equal(invoice.type, "SALE");
    assert.equal(invoice.stockMode, "STOCK_LINKED");
    assert.equal(invoice.stockAppliedAt, null);
    assert.equal(await getProductQuantity(), quantityBefore);

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    const validatedInvoice =
      await invoiceService.applyStockToInvoice(invoice.id);

    assert.ok(validatedInvoice.stockAppliedAt);
    assert.equal(
      await getProductQuantity(),
      quantityBefore - invoiceQuantity
    );

    const movements = await prisma.stockMovement.findMany({
      where: { invoiceId: invoice.id }
    });

    assert.equal(movements.length, 1);
    assert.equal(movements[0].type, "OUT");
    assert.equal(movements[0].quantity, invoiceQuantity);
    assert.equal(movements[0].source, "INVOICE");

    await assert.rejects(
      () => invoiceService.applyStockToInvoice(invoice.id),
      /stock a deja ete applique/i
    );

    assert.equal(
      await getProductQuantity(),
      quantityBefore - invoiceQuantity
    );

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      1
    );
  });

  it("SALE STOCK_LINKED : un stock insuffisant annule toute la transaction", async () => {
    assert.ok(secondProduct, "Le deuxième produit de test doit exister.");

    const primaryQuantityBefore = await getProductQuantity();

    const secondProductBefore = await prisma.product.findUnique({
      where: { id: secondProduct.id },
      select: { quantity: true }
    });

    assert.ok(secondProductBefore);
    assert.ok(primaryQuantityBefore >= 2);
    assert.ok(secondProductBefore.quantity < 8);

    const invoice = await invoiceService.createInvoice({
      invoiceNumber: `SCRUM35-SALE-ROLLBACK-${randomUUID()}`,
      type: "SALE",
      source: "MANUAL",
      status: "UNPAID",
      customerId: customer.id,
      stockMode: "STOCK_LINKED",
      items: [
        {
          productId: product.id,
          quantity: 2,
          unitPrice: 15
        },
        {
          productId: secondProduct.id,
          quantity: 8,
          unitPrice: 12
        }
      ]
    });

    invoiceIds.push(invoice.id);

    assert.equal(await getProductQuantity(), primaryQuantityBefore);

    await assert.rejects(
      () => invoiceService.applyStockToInvoice(invoice.id),
      /stock insuffisant/i
    );

    assert.equal(await getProductQuantity(), primaryQuantityBefore);

    const secondProductAfter = await prisma.product.findUnique({
      where: { id: secondProduct.id },
      select: { quantity: true }
    });

    assert.equal(
      secondProductAfter.quantity,
      secondProductBefore.quantity
    );

    assert.equal(
      await prisma.stockMovement.count({
        where: { invoiceId: invoice.id }
      }),
      0
    );

    const invoiceAfter = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      select: { stockAppliedAt: true }
    });

    assert.equal(invoiceAfter.stockAppliedAt, null);
  });
});
