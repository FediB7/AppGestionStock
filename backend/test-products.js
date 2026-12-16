const prisma = require("./src/config/database");

async function testProducts() {
  let category;
  let product;

  try {
    console.log("=== TEST CATEGORY ===");

    category = await prisma.category.create({
      data: {
        name: `Test Category ${Date.now()}`,
        description: "Categorie de test"
      }
    });

    console.log("Categorie creee :", category.name);

    console.log("\n=== TEST PRODUCT ===");

    product = await prisma.product.create({
      data: {
        reference: `TEST-${Date.now()}`,
        name: "Produit de test",
        description: "Produit cree avec Prisma",
        brand: "Test Brand",
        purchasePrice: 12.5,
        sellingPrice: 18.9,
        quantity: 20,
        minQuantity: 5,
        categoryId: category.id
      }
    });

    console.log("Produit cree :", product.name);

    console.log("\n=== TEST RELATION ===");

    const result = await prisma.product.findUnique({
      where: { id: product.id },
      include: { category: true }
    });

    console.log("Produit :", result.name);
    console.log("Categorie associee :", result.category.name);

    console.log("\n=== TEST UNIQUE REFERENCE ===");

    try {
      await prisma.product.create({
        data: {
          reference: product.reference,
          name: "Produit duplicate",
          categoryId: category.id
        }
      });

      console.log("ERREUR : reference dupliquee acceptee");
    } catch (error) {
      console.log(
        error.code === "P2002"
          ? "SUCCESS : reference unique respectee"
          : error.message
      );
    }

    console.log("\n=== TEST UNIQUE CATEGORY ===");

    try {
      await prisma.category.create({
        data: { name: category.name }
      });

      console.log("ERREUR : categorie dupliquee acceptee");
    } catch (error) {
      console.log(
        error.code === "P2002"
          ? "SUCCESS : nom de categorie unique respecte"
          : error.message
      );
    }

  } catch (error) {
    console.error("Erreur pendant les tests :", error);
  } finally {
    if (product) {
      await prisma.product.delete({
        where: { id: product.id }
      });
    }

    if (category) {
      await prisma.category.delete({
        where: { id: category.id }
      });
    }

    await prisma.$disconnect();
  }
}

testProducts();