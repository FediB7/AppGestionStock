const prisma = require('../../config/database');

const PROFILE_MARKER = '__credit_customer_v1__:';
const ORDER_MARKER = '__credit_order_v1__:';

class CustomerServiceError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function requiredText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new CustomerServiceError(`${label} est obligatoire.`);
  }
  return value.trim();
}

function readProfile(notes) {
  if (!notes || !notes.startsWith(PROFILE_MARKER)) return { notes: notes || '' };
  try {
    return JSON.parse(notes.slice(PROFILE_MARKER.length));
  } catch (error) {
    console.error('Profil client enregistré illisible.', error);
    return { notes };
  }
}

function writeProfile(profile, notes) {
  return `${PROFILE_MARKER}${JSON.stringify({ ...profile, notes })}`;
}

function readOrder(description) {
  if (!description || !description.startsWith(ORDER_MARKER)) return null;
  try {
    return JSON.parse(description.slice(ORDER_MARKER.length));
  } catch (error) {
    console.error('Détails de commande client enregistrés illisibles.', error);
    return null;
  }
}

function writeOrder(order) {
  return `${ORDER_MARKER}${JSON.stringify(order)}`;
}

function mapPayment(payment) {
  return {
    id: payment.id,
    amount: payment.amount,
    paidAt: payment.paymentDate.toISOString(),
  };
}

function mapOrder(debt) {
  const details = readOrder(debt.description) || {
    sourceOrderId: undefined,
    reference: `CMD-${debt.id}`,
    selectedAt: debt.createdAt.toISOString(),
    items: [],
  };
  const payments = (debt.payments || []).map(mapPayment);
  const paidAmount = payments.reduce((total, payment) => total + payment.amount, 0);
  return {
    id: debt.id,
    sourceOrderId: details.sourceOrderId,
    reference: details.reference,
    selectedAt: details.selectedAt,
    items: details.items || [],
    total: debt.initialAmount,
    paidAmount,
    remainingAmount: debt.remainingAmount,
    payments,
  };
}

function mapCustomer(customer) {
  const profile = readProfile(customer.notes);
  const debts = (customer.debts || []).filter((debt) => debt.entityType === 'CUSTOMER');
  return {
    id: customer.id,
    customerNumber: profile.customerNumber || `CL-${customer.id.slice(-4).toUpperCase()}`,
    firstName: profile.firstName || customer.name,
    lastName: profile.lastName || '',
    phone: customer.phone || '',
    cin: profile.cin || '',
    grayCardNumber: profile.grayCardNumber || '',
    plateBefore: profile.plateBefore || '',
    plateAfter: profile.plateAfter || '',
    orders: debts.map(mapOrder),
  };
}

function customerData(body, customerNumber, existingNotes = '') {
  const firstName = requiredText(body.firstName, 'Le prénom');
  const lastName = requiredText(body.lastName, 'Le nom');
  const phone = requiredText(body.phone, 'Le numéro');
  const cin = requiredText(body.cin, 'Le CIN');
  const grayCardNumber = requiredText(body.grayCardNumber, 'Le numéro de carte grise');
  const plateBefore = requiredText(body.plateBefore, 'La partie numérique de la matricule');
  const plateAfter = requiredText(body.plateAfter, 'La partie régionale de la matricule');
  return {
    name: `${firstName} ${lastName}`,
    phone,
    notes: writeProfile({
      customerNumber,
      firstName,
      lastName,
      cin,
      grayCardNumber,
      plateBefore,
      plateAfter,
    }, existingNotes),
  };
}

async function nextCustomerNumber(tx) {
  const customers = await tx.customer.findMany({ select: { notes: true } });
  let max = 0;
  for (const customer of customers) {
    const number = Number(readProfile(customer.notes).customerNumber?.match(/\d+$/)?.[0] || 0);
    max = Math.max(max, number);
  }
  return `CL-${String(max + 1).padStart(4, '0')}`;
}

async function list() {
  const customers = await prisma.customer.findMany({
    orderBy: { createdAt: 'asc' },
    include: {
      debts: {
        where: { entityType: 'CUSTOMER' },
        orderBy: { createdAt: 'desc' },
        include: { payments: { orderBy: { paymentDate: 'asc' } } },
      },
    },
  });
  return customers.map(mapCustomer);
}

async function create(body) {
  const data = customerData(body, '');
  const customer = await prisma.$transaction(async (tx) => {
    const customerNumber = await nextCustomerNumber(tx);
    data.notes = customerData(body, customerNumber).notes;
    return tx.customer.create({
      data,
      include: { debts: { include: { payments: true } } },
    });
  });
  return mapCustomer(customer);
}

async function update(id, body) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new CustomerServiceError('Carnet client introuvable.', 404);
  const profile = readProfile(existing.notes);
  const customer = await prisma.customer.update({
    where: { id },
    data: customerData(
      body,
      profile.customerNumber || `CL-${id.slice(-4).toUpperCase()}`,
      profile.notes || '',
    ),
    include: {
      debts: {
        where: { entityType: 'CUSTOMER' },
        include: { payments: { orderBy: { paymentDate: 'asc' } } },
      },
    },
  });
  return mapCustomer(customer);
}

async function remove(id) {
  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { id },
      include: { debts: { where: { entityType: 'CUSTOMER' } } },
    });
    if (!customer) throw new CustomerServiceError('Carnet client introuvable.', 404);
    const unpaid = customer.debts.find((debt) => debt.remainingAmount > 0);
    if (unpaid) {
      throw new CustomerServiceError(
        `Suppression impossible : il reste ${unpaid.remainingAmount.toFixed(3)} DT à payer.`,
        409,
      );
    }
    const debtIds = customer.debts.map((debt) => debt.id);
    if (debtIds.length) {
      await tx.payment.deleteMany({ where: { debtId: { in: debtIds } } });
      await tx.debt.deleteMany({ where: { id: { in: debtIds } } });
    }
    await tx.customer.delete({ where: { id } });
    return { id };
  });
}

async function createOrder(customerId, body) {
  const reference = requiredText(body.reference, 'La référence de commande');
  if (!Array.isArray(body.items)) {
    throw new CustomerServiceError('La liste des produits de commande est invalide.');
  }
  const items = body.items.map((item) => {
    const quantity = Number(item.quantity);
    const sellingPrice = Number(item.sellingPrice);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new CustomerServiceError('La quantité doit être un entier supérieur à zéro.');
    }
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      throw new CustomerServiceError('Le prix de vente est invalide.');
    }
    return {
      productReference: requiredText(item.productReference, 'La référence du produit'),
      productName: requiredText(item.productName, 'Le nom du produit'),
      quantity,
      sellingPrice: Number(sellingPrice.toFixed(3)),
    };
  });
  const total = Number(items.reduce((sum, item) => sum + item.quantity * item.sellingPrice, 0).toFixed(3));
  const selectedAt = typeof body.selectedAt === 'string' && body.selectedAt
    ? body.selectedAt
    : new Date().toISOString();

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) throw new CustomerServiceError('Carnet client introuvable.', 404);

  const duplicate = await prisma.debt.findFirst({
    where: { customerId, description: { contains: reference } },
    include: { payments: true },
  });
  if (duplicate && readOrder(duplicate.description)?.reference === reference) {
    return mapOrder(duplicate);
  }

  const sourceOrderId = typeof body.id === 'string' ? body.id : undefined;
  if (sourceOrderId) {
    const existingOrders = await prisma.debt.findMany({
      where: { customerId, entityType: 'CUSTOMER' },
      include: { payments: true },
    });
    const existing = existingOrders.find(
      (candidate) => readOrder(candidate.description)?.sourceOrderId === sourceOrderId,
    );
    if (existing) return mapOrder(existing);
  }

  const debt = await prisma.debt.create({
    data: {
      entityType: 'CUSTOMER',
      description: writeOrder({
        sourceOrderId,
        reference,
        selectedAt,
        items,
      }),
      initialAmount: total,
      remainingAmount: total,
      status: total === 0 ? 'PAID' : 'PENDING',
      customerId,
    },
    include: { payments: true },
  });
  return mapOrder(debt);
}

async function returnOrderItem(customerId, debtId, productReference) {
  return prisma.$transaction(async (tx) => {
    const debt = await tx.debt.findFirst({
      where: { id: debtId, customerId, entityType: 'CUSTOMER' },
      include: { payments: true },
    });
    if (!debt) throw new CustomerServiceError('Commande client introuvable.', 404);
    const details = readOrder(debt.description);
    if (!details) throw new CustomerServiceError('Détails de commande introuvables.', 404);
    const itemIndex = details.items.findIndex((item) => item.productReference === productReference);
    if (itemIndex < 0) throw new CustomerServiceError('Produit de commande introuvable.', 404);
    details.items.splice(itemIndex, 1);
    const total = Number(details.items.reduce(
      (sum, item) => sum + item.quantity * item.sellingPrice,
      0,
    ).toFixed(3));
    const paid = debt.payments.reduce((sum, payment) => sum + payment.amount, 0);
    const remaining = Number(Math.max(0, total - paid).toFixed(3));
    await tx.debt.update({
      where: { id: debtId },
      data: {
        description: writeOrder(details),
        initialAmount: total,
        remainingAmount: remaining,
        status: remaining === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING',
      },
    });
    return mapOrder({
      ...debt,
      description: writeOrder(details),
      initialAmount: total,
      remainingAmount: remaining,
    });
  });
}

module.exports = {
  list,
  create,
  update,
  remove,
  createOrder,
  returnOrderItem,
  mapCustomer,
  mapOrder,
  readOrder,
  CustomerServiceError,
};