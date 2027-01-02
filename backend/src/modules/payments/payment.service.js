const prisma = require('../../config/database');

class PaymentServiceError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function paymentInput(body) {
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new PaymentServiceError('Le montant du paiement doit être supérieur à zéro.');
  }
  const paymentDate = body.paidAt ? new Date(body.paidAt) : new Date();
  if (Number.isNaN(paymentDate.getTime())) {
    throw new PaymentServiceError('La date du paiement est invalide.');
  }
  return { amount: Number(amount.toFixed(3)), paymentDate };
}

function statusFor(remaining, paid) {
  if (remaining <= 0) return 'PAID';
  return paid > 0 ? 'PARTIAL' : 'PENDING';
}

async function createForCustomerOrder(customerId, debtId, body) {
  const { amount, paymentDate } = paymentInput(body);
  return prisma.$transaction(async (tx) => {
    const debt = await tx.debt.findFirst({
      where: { id: debtId, customerId, entityType: 'CUSTOMER' },
      include: { payments: true },
    });
    if (!debt) throw new PaymentServiceError('Dette client introuvable.', 404);
    if (amount > debt.remainingAmount) {
      throw new PaymentServiceError(
        `Le paiement ne peut pas dépasser ${debt.remainingAmount.toFixed(3)} DT.`,
      );
    }
    const payment = await tx.payment.create({
      data: {
        amount,
        paymentDate,
        method: body.method || null,
        reference: body.reference || null,
        notes: body.notes || null,
        debtId,
      },
    });
    const remaining = Number((debt.remainingAmount - amount).toFixed(3));
    const paid = debt.initialAmount - remaining;
    await tx.debt.update({
      where: { id: debtId },
      data: {
        remainingAmount: remaining,
        status: statusFor(remaining, paid),
      },
    });
    const updatedDebt = await tx.debt.findUnique({
      where: { id: debtId },
      include: { payments: { orderBy: { paymentDate: 'asc' } } },
    });
    const customerService = require('../customers/customer.service');
    return customerService.mapOrder(updatedDebt);
  });
}

async function createForSupplierInvoice(invoiceId, body) {
  const { amount, paymentDate } = paymentInput(body);
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        supplier: true,
        debt: { include: { payments: true } },
      },
    });
    if (!invoice?.debt) throw new PaymentServiceError('Facture fournisseur introuvable.', 404);
    if (amount > invoice.debt.remainingAmount) {
      throw new PaymentServiceError(
        `Le paiement ne peut pas dépasser ${invoice.debt.remainingAmount.toFixed(3)} DT.`,
      );
    }
    await tx.payment.create({
      data: {
        amount,
        paymentDate,
        method: body.method || null,
        reference: body.reference || null,
        notes: body.notes || null,
        debtId: invoice.debt.id,
      },
    });
    const paidAmount = Number((invoice.paidAmount + amount).toFixed(3));
    const remaining = Number((invoice.debt.remainingAmount - amount).toFixed(3));
    const status = statusFor(remaining, paidAmount);
    await tx.debt.update({
      where: { id: invoice.debt.id },
      data: { remainingAmount: remaining, status },
    });
    await tx.purchaseInvoice.update({
      where: { id: invoiceId },
      data: { paidAmount, status },
    });
    const updated = await tx.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        supplier: true,
        debt: { include: { payments: { orderBy: { paymentDate: 'asc' } } } },
      },
    });
    const supplierService = require('../suppliers/supplier.service');
    return supplierService.mapInvoice(updated);
  });
}

module.exports = {
  createForCustomerOrder,
  createForSupplierInvoice,
  PaymentServiceError,
};