
const ApiError = require("../shared/utils/ApiError");

function errorHandler(err, req, res, next) {
  console.error("Erreur API :", err);

  // Évite de modifier une réponse HTTP déjà envoyée.
  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    err instanceof ApiError ? err.statusCode : 500;

  const response = {
    status: "error",
    message:
      statusCode === 500
        ? "Une erreur interne est survenue."
        : err.message,
  };

  if (err instanceof ApiError && err.details) {
    response.details = err.details;
  }

  if (process.env.NODE_ENV === "development" && statusCode === 500) {
    response.stack = err.stack;
  }

  return res.status(statusCode).json(response);
}

module.exports = errorHandler;