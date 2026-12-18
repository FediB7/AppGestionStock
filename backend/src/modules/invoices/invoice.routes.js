
const express = require("express");
const router = express.Router();

const invoiceController = require("./invoice.controller");

// GET /api/invoices - Liste et filtres
router.get("/", invoiceController.getAllInvoices);

// GET /api/invoices/:id - Détail
router.get("/:id", invoiceController.getInvoiceById);

// POST /api/invoices - Création
router.post("/", invoiceController.createInvoice);

// PUT /api/invoices/:id - Modification
router.put("/:id", invoiceController.updateInvoice);

// PATCH /api/invoices/:id/archive - Archivage contrôlé
router.patch("/:id/archive", invoiceController.archiveInvoice);

module.exports = router;
