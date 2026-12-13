
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const {
  updateExpense,
  deleteExpense,
} = require("../controllers/expenseController");

router.use(protect);

router.route("/:id").put(updateExpense).delete(deleteExpense);

module.exports = router;
