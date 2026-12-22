const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const testDatabasePath = path.join(__dirname, "..", "test-scrum35.db");
if (!fs.existsSync(testDatabasePath)) {
  throw new Error("Base test-scrum35.db introuvable. Exécute d'abord les migrations de test.");
}

process.env.DATABASE_URL = "file:./test-scrum35.db";
const prisma = require("../src/config/database");
const productService = require("../src/modules/products/product.service");

describe("Stock automatique depuis le catalogue produit", () => {
  let category;
  let suffix;
  const productIds = [];

  async function createTestProduct(quantity = 0) {
    const product = await productService.createProduct({
      reference: `AUTO-STOCK-${suffix}-${productIds.length + 1}`,
      name: `Produit test automatique ${productIds.length + 1}`,
      description: "Test isolé",
      brand: "Test",
      purchasePrice: 10,
      sellingPrice: 15,
      quantity,
      minQuantity: 1,
      categoryId: category.id
    });
    productIds.push(product.id);
    return product;
  }

  before(async () => {
    suffix = randomUUID().slice(0, 8);
    category = await prisma.category.create({
      data: { name: `AUTO-STOCK-CATEGORY-${suffix}` }
    });
  });

  after(async () => {
    if (productIds.length > 0) {
      await prisma.stockMovement.deleteMany({
        where: { productId: { in: productIds } }
      });
      await prisma.product.deleteMany({
        where: { id: { in: productIds } }
      });
    }
    if (category) {
      await prisma.category.delete({ where: { id: category.id } });
    }
    await prisma.$disconnect();
  });

  it("crée une entrée IN lorsque le produit est créé avec un stock initial", async () => {
    const product = await createTestProduct(6);
    assert.equal(product.quantity, 6);

    const movements = await prisma.stockMovement.findMany({
      where: { productId: product.id }
    });
    assert.equal(movements.length, 1);
    assert.equal(movements[0].type, "IN");
    assert.equal(movements[0].quantity, 6);
    assert.equal(movements[0].source, "PRODUCT");
    assert.match(movements[0].reason, /stock initial/i);
  });

  it("ne crée aucun mouvement si le stock initial est zéro", async () => {
    const product = await createTestProduct(0);
    assert.equal(product.quantity, 0);
    assert.equal(await prisma.stockMovement.count({ where: { productId: product.id } }), 0);
  });

  it("crée une sortie OUT et diminue le stock lors d'une vente", async () => {
    const product = await createTestProduct(5);
    const result = await productService.sellProduct(product.id, { quantity: 2 });

    assert.equal(result.product.quantity, 3);
    assert.equal(result.movement.type, "OUT");
    assert.equal(result.movement.quantity, 2);
    assert.equal(result.movement.source, "SALE");
    assert.equal(result.movement.reason, "Vente en magasin");
    assert.equal(await prisma.stockMovement.count({ where: { productId: product.id } }), 2);
  });

  it("refuse une vente supérieure au stock sans modifier le produit", async () => {
    const product = await createTestProduct(1);
    await assert.rejects(
      () => productService.sellProduct(product.id, { quantity: 2 }),
      /stock insuffisant/i
    );

    const unchanged = await prisma.product.findUnique({ where: { id: product.id } });
    assert.equal(unchanged.quantity, 1);
    assert.equal(await prisma.stockMovement.count({
      where: { productId: product.id, type: "OUT" }
    }), 0);
  });

  it("crée un mouvement IN lors d'une augmentation du stock depuis la fiche produit", async () => {
    const product = await createTestProduct(4);

    await productService.updateProduct(product.id, {
      reference: product.reference,
      name: product.name,
      purchasePrice: product.purchasePrice,
      sellingPrice: product.sellingPrice,
      quantity: 7,
      minQuantity: product.minQuantity,
      categoryId: category.id
    });

    const updated = await prisma.product.findUnique({ where: { id: product.id } });
    assert.equal(updated.quantity, 7);

    const movement = await prisma.stockMovement.findFirst({
      where: { productId: product.id, type: "IN", source: "MANUAL" },
      orderBy: { createdAt: "desc" }
    });

    assert.ok(movement);
    assert.equal(movement.quantity, 3);
    assert.equal(movement.reason, "Ajustement manuel depuis la fiche produit");
  });

  it("crée un mouvement OUT lors d'une diminution du stock depuis la fiche produit", async () => {
    const product = await createTestProduct(7);

    await productService.updateProduct(product.id, {
      reference: product.reference,
      name: product.name,
      purchasePrice: product.purchasePrice,
      sellingPrice: product.sellingPrice,
      quantity: 4,
      minQuantity: product.minQuantity,
      categoryId: category.id
    });

    const updated = await prisma.product.findUnique({ where: { id: product.id } });
    assert.equal(updated.quantity, 4);

    const movement = await prisma.stockMovement.findFirst({
      where: { productId: product.id, type: "OUT", source: "MANUAL" },
      orderBy: { createdAt: "desc" }
    });

    assert.ok(movement);
    assert.equal(movement.quantity, 3);
    assert.equal(movement.reason, "Ajustement manuel depuis la fiche produit");
  });

  it("ne crée aucun mouvement lorsque le stock reste inchangé depuis la fiche produit", async () => {
    const product = await createTestProduct(4);

    const movementsBefore = await prisma.stockMovement.count({
      where: { productId: product.id }
    });

    await productService.updateProduct(product.id, {
      reference: product.reference,
      name: product.name,
      purchasePrice: product.purchasePrice,
      sellingPrice: product.sellingPrice,
      quantity: 4,
      minQuantity: product.minQuantity,
      categoryId: category.id
    });

    const updated = await prisma.product.findUnique({ where: { id: product.id } });
    assert.equal(updated.quantity, 4);

    const movementsAfter = await prisma.stockMovement.count({
      where: { productId: product.id }
    });

    assert.equal(movementsAfter, movementsBefore);
  });

  it("vend plusieurs produits du panier et crée un mouvement OUT par produit", async () => {
    const firstProduct = await createTestProduct(8);
    const secondProduct = await createTestProduct(5);

    const result = await productService.sellCart({
      items: [
        { productId: firstProduct.id, quantity: 2 },
        { productId: firstProduct.id, quantity: 1 },
        { productId: secondProduct.id, quantity: 2 }
      ]
    });

    assert.equal(result.totalItems, 2);
    assert.equal(result.totalUnits, 5);
    assert.match(result.saleReference, /^CART-/);
    assert.equal(result.items.length, 2);

    const firstAfter = await prisma.product.findUnique({ where: { id: firstProduct.id } });
    const secondAfter = await prisma.product.findUnique({ where: { id: secondProduct.id } });
    assert.equal(firstAfter.quantity, 5);
    assert.equal(secondAfter.quantity, 3);

    const movements = await prisma.stockMovement.findMany({
      where: {
        productId: { in: [firstProduct.id, secondProduct.id] },
        type: "OUT"
      }
    });
    assert.equal(movements.length, 2);
    assert.ok(movements.every((movement) => movement.source === "SALE"));
    assert.ok(movements.every((movement) => movement.reference === result.saleReference));
    assert.deepEqual(
      movements.map((movement) => movement.quantity).sort((a, b) => a - b),
      [2, 3]
    );
  });

  it("annule toute la vente du panier si un seul produit a un stock insuffisant", async () => {
    const firstProduct = await createTestProduct(6);
    const secondProduct = await createTestProduct(1);

    await assert.rejects(
      () => productService.sellCart({
        items: [
          { productId: firstProduct.id, quantity: 3 },
          { productId: secondProduct.id, quantity: 2 }
        ]
      }),
      /stock insuffisant/i
    );

    const firstAfter = await prisma.product.findUnique({ where: { id: firstProduct.id } });
    const secondAfter = await prisma.product.findUnique({ where: { id: secondProduct.id } });
    assert.equal(firstAfter.quantity, 6);
    assert.equal(secondAfter.quantity, 1);

    const outMovements = await prisma.stockMovement.count({
      where: {
        productId: { in: [firstProduct.id, secondProduct.id] },
        type: "OUT"
      }
    });
    assert.equal(outMovements, 0);
  });

});
