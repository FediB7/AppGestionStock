const dashboardService = require("./dashboard.service");
const asyncHandler = require("../../middlewares/asyncHandler");

const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getDashboardStats();
  res.status(200).json({ status: "success", data: stats });
});

module.exports = { getDashboardStats };