module.exports = (error, req, res, next) => {
  console.error('Erreur API :', error);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: 'Une erreur interne est survenue.' });
};