const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  getDashboardSummary,
  dismissDashboardActivity,
} = require("../controllers/dashboardController");

const router = express.Router();

router.get("/summary", protect, getDashboardSummary);
router.post("/activity/dismiss", protect, dismissDashboardActivity);

module.exports = router;
