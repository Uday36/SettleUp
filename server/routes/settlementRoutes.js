const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
  confirmSettlement,
  cancelSettlement,
} = require("../controllers/settlementController");

router.use(protect);

router.post("/:id/confirm", confirmSettlement);
router.patch("/:id/cancel", cancelSettlement);

module.exports = router;