const multer = require("multer");

const ApiError = require("../shared/utils/ApiError");
const {
  MAX_FILE_SIZE_BYTES
} = require("../modules/invoices/document-storage.service");

// =====================================================
// MULTER CONFIGURATION
// =====================================================

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
    fields: 0,
    parts: 1
  }
});

// =====================================================
// INVOICE DOCUMENT UPLOAD MIDDLEWARE
// =====================================================

/**
 * Reçoit un seul fichier dans le champ "document".
 *
 * Le fichier reste en mémoire temporairement.
 * Sa signature réelle sera vérifiée par
 * document-storage.service.js avant son enregistrement.
 */
function uploadInvoiceDocument(req, res, next) {
  upload.single("document")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      switch (error.code) {
        case "LIMIT_FILE_SIZE":
          return next(
            new ApiError(
              413,
              "La taille maximale autorisee est de 10 Mo."
            )
          );

        case "LIMIT_FILE_COUNT":
          return next(
            new ApiError(
              400,
              "Un seul document est autorise par requete."
            )
          );

        case "LIMIT_UNEXPECTED_FILE":
          return next(
            new ApiError(
              400,
              'Le champ du fichier doit etre "document".'
            )
          );

        case "LIMIT_FIELD_COUNT":
        case "LIMIT_PART_COUNT":
          return next(
            new ApiError(
              400,
              "La requete contient trop de champs ou de fichiers."
            )
          );

        default:
          return next(
            new ApiError(
              400,
              "Impossible de traiter le document envoye."
            )
          );
      }
    }

    return next(error);
  });
}

module.exports = uploadInvoiceDocument;