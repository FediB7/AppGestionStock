const invoiceDocumentService = require("./invoice-document.service");
const asyncHandler = require("../../middlewares/asyncHandler");

// =====================================================
// POST /api/invoices/:id/documents
// =====================================================

const uploadInvoiceDocument = asyncHandler(async (req, res) => {
  const document = await invoiceDocumentService.uploadInvoiceDocument(
    req.params.id,
    req.file
  );

  res.status(201).json({
    status: "success",
    message: "Document ajoute avec succes.",
    data: document
  });
});

// =====================================================
// GET /api/invoices/:id/documents
// =====================================================

const getInvoiceDocuments = asyncHandler(async (req, res) => {
  const documents = await invoiceDocumentService.getInvoiceDocuments(
    req.params.id
  );

  res.status(200).json({
    status: "success",
    results: documents.length,
    data: documents
  });
});

// =====================================================
// GET /api/invoices/:id/documents/:documentId
// =====================================================

const getInvoiceDocument = asyncHandler(async (req, res, next) => {
  const result = await invoiceDocumentService.getInvoiceDocument(
    req.params.id,
    req.params.documentId
  );

  const { document, filePath } = result;

  // Seuls les types verifies par le service de stockage
  // peuvent etre servis au navigateur.
  res.setHeader("Content-Type", document.mimeType);

  // Par defaut, le document est telecharge.
  // ?inline=true permet l'aperçu dans le navigateur.
  const disposition = req.query.inline === "true"
    ? "inline"
    : "attachment";

  const encodedFilename = encodeURIComponent(document.originalName)
    .replace(/[!'()*]/g, (character) => {
      return `%${character.charCodeAt(0).toString(16).toUpperCase()}`;
    });

  res.setHeader(
    "Content-Disposition",
    `${disposition}; filename*=UTF-8''${encodedFilename}`
  );

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");

  res.sendFile(filePath, (error) => {
    if (error && !res.headersSent) {
      next(error);
    } else if (error) {
      console.error("Erreur lors de l'envoi du document :", error);
    }
  });
});

// =====================================================
// DELETE /api/invoices/:id/documents/:documentId
// =====================================================

const deleteInvoiceDocument = asyncHandler(async (req, res) => {
  const document = await invoiceDocumentService.deleteInvoiceDocument(
    req.params.id,
    req.params.documentId
  );

  res.status(200).json({
    status: "success",
    message: "Document supprime avec succes.",
    data: document
  });
});

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
  uploadInvoiceDocument,
  getInvoiceDocuments,
  getInvoiceDocument,
  deleteInvoiceDocument
};