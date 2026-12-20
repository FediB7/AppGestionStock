const express = require("express");
const router = express.Router();

const invoiceController = require("./invoice.controller");
const invoiceDocumentController = require("./invoice-document.controller");

const uploadInvoiceDocument = require("../../middlewares/invoice-upload");

// =====================================================
// INVOICE DOCUMENT ROUTES
// =====================================================

// POST /api/invoices/:id/documents
// Upload d'un document
router.post(
  "/:id/documents",
  uploadInvoiceDocument,
  invoiceDocumentController.uploadInvoiceDocument
);

// GET /api/invoices/:id/documents
// Liste des documents
router.get(
  "/:id/documents",
  invoiceDocumentController.getInvoiceDocuments
);

// GET /api/invoices/:id/documents/:documentId
// Consultation ou telechargement
router.get(
  "/:id/documents/:documentId",
  invoiceDocumentController.getInvoiceDocument
);

// DELETE /api/invoices/:id/documents/:documentId
router.delete(
  "/:id/documents/:documentId",
  invoiceDocumentController.deleteInvoiceDocument
);

// =====================================================
// INVOICE ROUTES
// =====================================================

// POST /api/invoices/:id/validate-stock
router.post(
  "/:id/validate-stock",
  invoiceController.applyStockToInvoice
);

// GET /api/invoices
router.get("/", invoiceController.getAllInvoices);

// POST /api/invoices
router.post("/", invoiceController.createInvoice);

// PUT /api/invoices/:id
router.put("/:id", invoiceController.updateInvoice);

// PATCH /api/invoices/:id/archive
router.patch("/:id/archive", invoiceController.archiveInvoice);

// GET /api/invoices/:id
router.get("/:id", invoiceController.getInvoiceById);

module.exports = router;
