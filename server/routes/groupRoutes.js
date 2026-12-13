const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
  getGroups,
  createGroup,
  getGroupById,
  updateGroup,
  deleteGroup,
  addMember,
  removeMember,
} = require("../controllers/groupController");

const {
  getExpenses,
  createExpense,
} = require("../controllers/expenseController");

const {
  getGroupBalances,
} = require("../controllers/balanceController");

const {
  getGroupSettlements,
  createSettlement,
} = require("../controllers/settlementController");

router.use(protect);

router.route("/")
  .get(getGroups)
  .post(createGroup);

router.route("/:id")
  .get(getGroupById)
  .put(updateGroup)
  .delete(deleteGroup);

router.post("/:id/members", addMember);
router.delete("/:id/members/:userId", removeMember);

router.get("/:groupId/expenses", getExpenses);
router.post("/:groupId/expenses", createExpense);

router.get("/:groupId/balances", getGroupBalances);

router.route("/:groupId/settlements")
  .get(getGroupSettlements)
  .post(createSettlement);

module.exports = router;