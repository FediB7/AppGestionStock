const debtService = require('./debt.service');

exports.summary = async (req, res, next) => {
  try {
    const type = String(req.query.type || '').toUpperCase();
    res.json(await debtService.getSummary(type));
  } catch (error) {
    if (error instanceof debtService.DebtServiceError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    next(error);
  }
};