const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const ApiError = require("../../shared/utils/ApiError");

// =====================================================
// STORAGE CONFIGURATION
// =====================================================

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

// backend/storage/invoices/
const STORAGE_DIRECTORY = path.resolve(
  __dirname,
  "../../../storage/invoices"
);

// Chemin relatif enregistré en base de données.
const RELATIVE_DIRECTORY = "storage/invoices";

// =====================================================
// FILE TYPE DETECTION
// =====================================================

const FILE_TYPES = {
  PDF: {
    mimeType: "application/pdf",
    extension: ".pdf"
  },
  JPEG: {
    mimeType: "image/jpeg",
    extension: ".jpg"
  },
  PNG: {
    mimeType: "image/png",
    extension: ".png"
  },
  WEBP: {
    mimeType: "image/webp",
    extension: ".webp"
  }
};

/**
 * Identifie le type réel d'un fichier à partir
 * de sa signature binaire (magic bytes).
 *
 * On ne fait pas confiance au MIME type envoyé
 * par le navigateur.
 */
function detectFileType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // PDF : recherche de la signature %PDF-
  // dans les premiers octets du fichier.
  const pdfHeader = Buffer.from("%PDF-", "ascii");
  const pdfOffset = buffer.indexOf(pdfHeader);

  if (pdfOffset >= 0 && pdfOffset < 1024) {
    return FILE_TYPES.PDF;
  }

  // JPEG : FF D8 FF
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return FILE_TYPES.JPEG;
  }

  // PNG : 89 50 4E 47 0D 0A 1A 0A
  const pngSignature = Buffer.from(
    "89504e470d0a1a0a",
    "hex"
  );

  if (buffer.subarray(0, 8).equals(pngSignature)) {
    return FILE_TYPES.PNG;
  }

  // WEBP : RIFF....WEBP
  const isRiff = buffer.toString("ascii", 0, 4) === "RIFF";
  const isWebp = buffer.toString("ascii", 8, 12) === "WEBP";

  if (isRiff && isWebp) {
    return FILE_TYPES.WEBP;
  }

  return null;
}

// =====================================================
// ORIGINAL FILENAME VALIDATION
// =====================================================

/**
 * Nettoie le nom original pour éviter les chemins
 * malveillants et les caractères de contrôle.
 *
 * Le nom original est uniquement une métadonnée.
 * Il n'est jamais utilisé comme nom physique.
 */
function sanitizeOriginalName(originalName) {
  if (typeof originalName !== "string" || !originalName.trim()) {
    return "document";
  }

  const filename = originalName
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();

  return (filename || "document").slice(0, 255);
}

// =====================================================
// FILE STORAGE
// =====================================================

/**
 * Enregistre un document dans le répertoire applicatif.
 *
 * @param {Object} file Fichier reçu par Multer memoryStorage.
 * @returns {Promise<Object>} Métadonnées pour Prisma.
 */
async function saveInvoiceFile(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new ApiError(400, "Aucun fichier valide n'a ete fourni.");
  }

  const buffer = file.buffer;

  if (buffer.length === 0) {
    throw new ApiError(400, "Le fichier est vide.");
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new ApiError(
      413,
      "La taille maximale autorisee est de 10 Mo."
    );
  }

  // Vérification du contenu réel.
  const detectedType = detectFileType(buffer);

  if (!detectedType) {
    throw new ApiError(
      415,
      "Format non autorise. Formats acceptes : PDF, JPG, PNG et WEBP."
    );
  }

  // Génération du nom physique unique.
  const storedName = `${randomUUID()}${detectedType.extension}`;

  const relativePath = `${RELATIVE_DIRECTORY}/${storedName}`;

  const absolutePath = path.join(
    STORAGE_DIRECTORY,
    storedName
  );

  // Création du répertoire si nécessaire.
  await fs.mkdir(STORAGE_DIRECTORY, {
    recursive: true
  });

  // Écriture exclusive pour éviter tout écrasement.
  await fs.writeFile(absolutePath, buffer, {
    flag: "wx"
  });

  return {
    originalName: sanitizeOriginalName(file.originalname),
    storedName,
    mimeType: detectedType.mimeType,
    size: buffer.length,
    relativePath
  };
}

// =====================================================
// FILE PATH RESOLUTION
// =====================================================

/**
 * Résout un chemin relatif enregistré en base.
 *
 * Refuse tout chemin qui sort du répertoire
 * autorisé de stockage.
 */
function getInvoiceFilePath(relativePath) {
  if (typeof relativePath !== "string") {
    throw new ApiError(400, "Chemin de document invalide.");
  }

  const normalizedPath = relativePath.replace(/\\/g, "/");

  const filename = normalizedPath.slice(
    `${RELATIVE_DIRECTORY}/`.length
  );

  const expectedPrefix = `${RELATIVE_DIRECTORY}/`;

  const validFilename =
    /^[a-f0-9-]+\.(pdf|jpg|png|webp)$/i.test(filename);

  if (
    !normalizedPath.startsWith(expectedPrefix) ||
    !validFilename ||
    normalizedPath !== `${expectedPrefix}${filename}`
  ) {
    throw new ApiError(400, "Chemin de document invalide.");
  }

  return path.join(STORAGE_DIRECTORY, filename);
}

// =====================================================
// FILE DELETION
// =====================================================

/**
 * Supprime le fichier physique associé à un chemin relatif.
 *
 * Une absence de fichier n'est pas considérée comme
 * une erreur : cela permet aussi de nettoyer les
 * métadonnées si le fichier a déjà disparu.
 */
async function deleteInvoiceFile(relativePath) {
  const absolutePath = getInvoiceFilePath(relativePath);

  try {
    await fs.unlink(absolutePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
  MAX_FILE_SIZE_BYTES,
  STORAGE_DIRECTORY,
  saveInvoiceFile,
  getInvoiceFilePath,
  deleteInvoiceFile
};