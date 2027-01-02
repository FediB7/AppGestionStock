const prisma = require('../../config/database');

const SUPPLIER_META_MARKER = '__credit_supplier_v1__:';

class SupplierServiceError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function requiredText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new SupplierServiceError(`${label} est obligatoire.`);
  }
  return value.trim();
}

function validDate(value, label) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new SupplierServiceError(`${label} est invalide.`);
  }
  return date;
}

function validAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new SupplierServiceError('Le montant total doit être supérieur à zéro.');
  }
  return Number(amount.toFixed(3));
}

function readSupplierMeta(notes) {
  if (!notes || !notes.startsWith(SUPPLIER_META_MARKER)) {
    return { code: '', notes: notes || '' };
  }
  try {
    return JSON.parse(notes.slice(SUPPLIER_META_MARKER.length));
  } catch (error) {
    console.error('Informations fournisseur enregistrées illisibles.', error);
    return { code: '', notes };
  }
}

function writeSupplierMeta(code, notes = '') {
  return `${SUPPLIER_META_MARKER}${JSON.stringify({ code, notes })}`;
}

function mapInvoice(invoice) {
  const debt = invoice.debt;
  const meta = readSupplierMeta(invoice.supplier.notes);
  const payments = debt?.payments || [];
  const paid = payments.length
    ? payments.reduce((sum, payment) => sum + payment.amount, 0)
    : invoice.paidAmount;
  const remaining = debt
    ? debt.remainingAmount
    : Number(Math.max(0, invoice.totalAmount - paid).toFixed(3));
  return {
    id: invoice.id,
    party: invoice.supplier.name,
    code: meta.code || invoice.supplier.taxNumber || '',
    phone: invoice.supplier.phone || '',
    email: invoice.supplier.email || '',
    reference: invoice.invoiceNumber,
    date: invoice.invoiceDate.toISOString().slice(0, 10),
    dueDate: debt?.dueDate?.toISOString().slice(0, 10) || '',
    total: invoice.totalAmount,
    paid,
    remaining,
    status: remaining <= 0 ? 'Payée' : paid > 0 ? 'Partiellement payée' : 'En attente',
    payments: payments.map((payment) => ({
      id: payment.id,
      amount: payment.amount,
      paidAt: payment.paymentDate.toISOString(),
    })),
  };
}

async function findOrCreateSupplier(tx, { party, code, phone, email }) {
  const suppliers = await tx.supplier.findMany();
  const existing = suppliers.find((supplier) => readSupplierMeta(supplier.notes).code === code);
  const data = {
    name: party,
    phone,
    email,
    notes: writeSupplierMeta(code, existing ? readSupplierMeta(existing.notes).notes : ''),
  };
  return existing
    ? tx.supplier.update({ where: { id: existing.id }, data })
    : tx.supplier.create({ data });
}

async function listInvoices() {
  const invoices = await prisma.purchaseInvoice.findMany({
    orderBy: { invoiceDate: 'desc' },
    include: {
      supplier: true,
      debt: { include: { payments: { orderBy: { paymentDate: 'asc' } } } },
    },
  });
  return invoices.map(mapInvoice);
}

async function createInvoice(body) {
  const party = requiredText(body.party, 'Le nom du fournisseur');
  const code = requiredText(body.code, 'Le code fournisseur');
  const phone = requiredText(body.phone, 'Le numéro du fournisseur');
  const email = requiredText(body.email, 'L’email du fournisseur');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new SupplierServiceError('L’adresse email du fournisseur est invalide.');
  }
  const reference = requiredText(body.reference, 'La référence de facture');
  const total = validAmount(body.total);
  const invoiceDate = validDate(body.date, 'La date de facture');
  const dueDate = validDate(body.dueDate, 'La date d’échéance');

  try {
    const invoice = await prisma.$transaction(async (tx) => {
      const supplier = await findOrCreateSupplier(tx, { party, code, phone, email });
      const createdInvoice = await tx.purchaseInvoice.create({
        data: {
          invoiceNumber: reference,
          invoiceDate,
          totalAmount: total,
          paidAmount: 0,
          status: 'UNPAID',
          supplierId: supplier.id,
        },
      });
      await tx.debt.create({
        data: {
          entityType: 'SUPPLIER',
          description: `Facture ${reference}`,
          initialAmount: total,
          remainingAmount: total,
          dueDate,
          status: 'PENDING',
          supplierId: supplier.id,
          purchaseInvoiceId: createdInvoice.id,
        },
      });
      return tx.purchaseInvoice.findUnique({
        where: { id: createdInvoice.id },
        include: {
          supplier: true,
          debt: { include: { payments: { orderBy: { paymentDate: 'asc' } } } },
        },
      });
    });
    return mapInvoice(invoice);
  } catch (error) {
    if (error.code === 'P2002') {
      throw new SupplierServiceError('Cette référence de facture existe déjà pour ce fournisseur.', 409);
    }
    throw error;
  }
}

async function removeInvoice(invoiceId) {
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: { debt: true },
    });
    if (!invoice) throw new SupplierServiceError('Facture fournisseur introuvable.', 404);
    if (!invoice.debt || invoice.debt.remainingAmount > 0) {
      throw new SupplierServiceError(
        'La facture ne peut être supprimée que lorsque le reste à payer est nul.',
        409,
      );
    }
    await tx.payment.deleteMany({ where: { debtId: invoice.debt.id } });
    await tx.debt.delete({ where: { id: invoice.debt.id } });
    await tx.purchaseInvoice.delete({ where: { id: invoiceId } });
    return { id: invoiceId };
  });
}

module.exports = {
  listInvoices,
  createInvoice,
  removeInvoice,
  mapInvoice,
  SupplierServiceError,
};