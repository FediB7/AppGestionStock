
const invoiceService = require("./invoice.service");
const asyncHandler = require("../../middlewares/asyncHandler");

// GET /api/invoices
const getAllInvoices = asyncHandler(async (req, res) => {
  const invoices = await invoiceService.getAllInvoices(req.query);

  res.status(200).json({
    status: "success",
    results: invoices.length,
    data: invoices
  });
});

// GET /api/invoices/:id
const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.getInvoiceById(req.params.id);

  res.status(200).json({
    status: "success",
    data: invoice
  });
});

// POST /api/invoices
const createInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.createInvoice(req.body);

  res.status(201).json({
    status: "success",
    message: "Facture creee avec succes.",
    data: invoice
  });
});

// PUT /api/invoices/:id
const updateInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.updateInvoice(
    req.params.id,
    req.body
  );

  res.status(200).json({
    status: "success",
    message: "Facture modifiee avec succes.",
    data: invoice
  });
});

// PATCH /api/invoices/:id/archive
const archiveInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.archiveInvoice(req.params.id);

  res.status(200).json({
    status: "success",
    message: "Facture archivee avec succes.",
    data: invoice
  });
});

// POST /api/invoices/:id/validate-stock
const applyStockToInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.applyStockToInvoice(req.params.id);

  res.status(200).json({
    status: "success",
    message: "Le stock a ete mis a jour depuis la facture.",
    data: invoice
  });
});

module.exports = {
  getAllInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  applyStockToInvoice,
  archiveInvoice
};
