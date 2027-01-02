const prisma = require('../../config/database');

class DebtServiceError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function getSummary(entityType) {
  if (!['CUSTOMER', 'SUPPLIER'].includes(entityType)) {
    throw new DebtServiceError('Le type de dette est invalide.');
  }
  const debts = await prisma.debt.findMany({
    where: { entityType },
    select: { initialAmount: true, remainingAmount: true },
  });
  const total = debts.reduce((sum, debt) => sum + debt.initialAmount, 0);
  const remaining = debts.reduce((sum, debt) => sum + debt.remainingAmount, 0);
  return {
    total,
    remaining,
    paid: Number((total - remaining).toFixed(3)),
    count: debts.length,
  };
}

module.exports = { getSummary, DebtServiceError };