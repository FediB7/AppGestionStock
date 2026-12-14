
const prisma = require('./src/config/database');

async function testDatabase() {
  try {
    await prisma.$connect();

    console.log('Connexion SQLite réussie !');

    const products = await prisma.product.findMany();
    console.log('Nombre de produits :', products.length);

  } catch (error) {
    console.error('Erreur de connexion :', error);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();
