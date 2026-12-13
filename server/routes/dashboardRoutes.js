const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  getDashboardSummary,
  getActivities,
} = require("../controllers/dashboardController");

const router = express.Router();

router.get("/summary", protect, getDashboardSummary);
router.get("/activity", protect, getActivities);

module.exports = router;
