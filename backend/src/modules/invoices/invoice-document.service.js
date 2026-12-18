const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");

const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");

const documentStorage = require("./document-storage.service");


// =====================================================
// DOCUMENT RESPONSE FIELDS
// =====================================================

// On ne retourne pas le chemin physique ni le nom interne
// dans les réponses publiques de l'API.
const documentSelect = {
  id: true,
  originalName: true,
  mimeType: true,
  size: true,
  createdAt: true
};

// =====================================================
// COMMON VALIDATION
// =====================================================

function normalizeId(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `${field} est obligatoire.`);
  }

  return value.trim();
}

// =====================================================
// INVOICE VALIDATION
// =====================================================

async function ensureInvoiceExists(invoiceId, options = {}) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      archivedAt: true
    }
  });

  if (!invoice) {
    throw new ApiError(404, "Facture introuvable.");
  }

  if (!options.allowArchived && invoice.archivedAt) {
    throw new ApiError(
      409,
      "Impossible de modifier les documents d'une facture archivee."
    );
  }

  return invoice;
}

// =====================================================
// ERROR HANDLING
// =====================================================

function handlePrismaError(error) {
  if (error instanceof ApiError) {
    throw error;
  }

  if (error.code === "P2002") {
    throw new ApiError(
      409,
      "Un document avec les memes informations existe deja."
    );
  }

  if (error.code === "P2003") {
    throw new ApiError(
      404,
      "La facture associee au document est introuvable."
    );
  }

  if (error.code === "P2025") {
    throw new ApiError(404, "Document introuvable.");
  }

  throw error;
}

// =====================================================
// POST /api/invoices/:id/documents
// =====================================================

async function uploadInvoiceDocument(invoiceId, file) {
  const id = normalizeId(invoiceId, "L'identifiant de facture");

  await ensureInvoiceExists(id);

  // Première étape : validation et écriture physique.
  const fileMetadata = await documentStorage.saveInvoiceFile(file);

  try {
    // Deuxième étape : enregistrement des métadonnées en base.
    return await prisma.invoiceDocument.create({
      data: {
        ...fileMetadata,
        invoiceId: id
      },
      select: documentSelect
    });
  } catch (error) {
    // Si Prisma échoue, on supprime le fichier déjà écrit.
    try {
      await documentStorage.deleteInvoiceFile(
        fileMetadata.relativePath
      );
    } catch (cleanupError) {
      console.error(
        "Erreur lors du nettoyage du fichier apres echec Prisma :",
        cleanupError
      );
    }

    handlePrismaError(error);
  }
}

// =====================================================
// GET /api/invoices/:id/documents
// =====================================================

async function getInvoiceDocuments(invoiceId) {
  const id = normalizeId(invoiceId, "L'identifiant de facture");

  await ensureInvoiceExists(id, { allowArchived: true });

  return prisma.invoiceDocument.findMany({
    where: {
      invoiceId: id
    },
    orderBy: {
      createdAt: "desc"
    },
    select: documentSelect
  });
}

// =====================================================
// GET DOCUMENT FOR DOWNLOAD / PREVIEW
// =====================================================

async function getInvoiceDocument(invoiceId, documentId) {
  const id = normalizeId(invoiceId, "L'identifiant de facture");

  const docId = normalizeId(
    documentId,
    "L'identifiant du document"
  );

  // La consultation reste autorisee pour une facture archivee.
  await ensureInvoiceExists(id, { allowArchived: true });

  const document = await prisma.invoiceDocument.findFirst({
    where: {
      id: docId,
      invoiceId: id
    }
  });

  if (!document) {
    throw new ApiError(404, "Document introuvable pour cette facture.");
  }

  const filePath = documentStorage.getInvoiceFilePath(
    document.relativePath
  );

  // Vérification de la présence physique du fichier.
  try {
    await fs.access(filePath);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new ApiError(
        404,
        "Le fichier physique du document est introuvable."
      );
    }

    throw error;
  }

  return {
    document: {
      id: document.id,
      originalName: document.originalName,
      mimeType: document.mimeType,
      size: document.size,
      createdAt: document.createdAt
    },
    filePath
  };
}

// =====================================================
// DELETE /api/invoices/:id/documents/:documentId
// =====================================================

async function deleteInvoiceDocument(invoiceId, documentId) {
  const id = normalizeId(invoiceId, "L'identifiant de facture");

  const docId = normalizeId(
    documentId,
    "L'identifiant du document"
  );

  await ensureInvoiceExists(id);

  const document = await prisma.invoiceDocument.findFirst({
    where: {
      id: docId,
      invoiceId: id
    }
  });

  if (!document) {
    throw new ApiError(
      404,
      "Document introuvable pour cette facture."
    );
  }

  const filePath = documentStorage.getInvoiceFilePath(
    document.relativePath
  );

  let quarantinePath = null;

  // Déplacement temporaire du fichier avant suppression en base.
  try {
    await fs.access(filePath);

    quarantinePath = `${filePath}.${randomUUID()}.deleting`;

    await fs.rename(filePath, quarantinePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }

    // Si le fichier physique a déjà disparu,
    // on peut quand même supprimer ses métadonnées.
  }

  try {
    const deletedDocument = await prisma.invoiceDocument.delete({
      where: {
        id: docId
      },
      select: documentSelect
    });

    // Suppression définitive après suppression en base.
    if (quarantinePath) {
      try {
        await fs.unlink(quarantinePath);
      } catch (cleanupError) {
        console.error(
          "Impossible de supprimer le fichier temporaire :",
          cleanupError
        );
      }
    }

    return deletedDocument;
  } catch (error) {
    // Si la suppression Prisma échoue,
    // restaurer le fichier à son emplacement initial.
    if (quarantinePath) {
      try {
        await fs.rename(quarantinePath, filePath);
      } catch (restoreError) {
        console.error(
          "Impossible de restaurer le document :",
          restoreError
        );
      }
    }

    handlePrismaError(error);
  }
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
  uploadInvoiceDocument,
  getInvoiceDocuments,
  getInvoiceDocument,
  deleteInvoiceDocument
};