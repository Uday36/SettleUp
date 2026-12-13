
const Expense = require("../models/Expense");
const Group = require("../models/Group");
const { calculateSplits } = require("../services/expenseService");
const { reconcilePendingSettlements } = require("../services/balanceService");

const isMember = (group, userId) =>
  group.members.some((member) =>
    member.user._id
      ? member.user._id.toString() === userId.toString()
      : member.user.toString() === userId.toString()
  );

const getGroup = async (groupId, userId) => {
  const group = await Group.findById(groupId);

  if (!group) {
    const error = new Error("Group not found");
    error.statusCode = 404;
    throw error;
  }

  if (!isMember(group, userId)) {
    const error = new Error("You are not a member of this group");
    error.statusCode = 403;
    throw error;
  }

  return group;
};

const populateExpense = (query) =>
  query
    .populate("paidBy", "name email avatarUrl")
    .populate("participants.user", "name email avatarUrl")
    .populate("createdBy", "name email avatarUrl");

const getExpenses = async (req, res) => {
  try {
    await getGroup(req.params.groupId, req.user._id);

    const expenses = await populateExpense(
      Expense.find({ group: req.params.groupId }).sort({ createdAt: -1 })
    );

    return res.status(200).json({
      success: true,
      expenses,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to fetch expenses",
    });
  }
};

const createExpense = async (req, res) => {
  try {
    const group = await getGroup(req.params.groupId, req.user._id);

    const { title, description, amountPaise, paidBy, splitType, participants } =
      req.body;

    if (!title || !paidBy || !splitType) {
      return res.status(400).json({
        message: "Title, payer and split type are required",
      });
    }

    const memberIds = group.members.map((member) =>
      member.user.toString()
    );

    if (!memberIds.includes(String(paidBy))) {
      return res.status(400).json({
        message: "Payer must be a group member",
      });
    }

    const validParticipants = calculateSplits({
      amountPaise,
      splitType,
      participants,
    });

    if (
      validParticipants.some(
        (item) => !memberIds.includes(String(item.user))
      )
    ) {
      return res.status(400).json({
        message: "All participants must belong to this group",
      });
    }

    const expense = await Expense.create({
      group: group._id,
      title: title.trim(),
      description: description || "",
      amountPaise,
      paidBy,
      splitType,
      participants: validParticipants,
      createdBy: req.user._id,
    });

    const populatedExpense = await populateExpense(
      Expense.findById(expense._id)
    );

    return res.status(201).json({
      success: true,
      message: "Expense added successfully",
      expense: populatedExpense,
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      message: error.message || "Failed to create expense",
    });
  }
};

const updateExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    const group = await getGroup(expense.group, req.user._id);

    const isCreator =
      expense.createdBy.toString() === req.user._id.toString();

    const isGroupCreator =
      group.createdBy.toString() === req.user._id.toString();

    if (!isCreator && !isGroupCreator) {
      return res.status(403).json({
        message: "You cannot edit this expense",
      });
    }

    const { title, description, amountPaise, paidBy, splitType, participants } =
      req.body;

    if (!title || !paidBy || !splitType) {
      return res.status(400).json({
        message: "Title, payer and split type are required",
      });
    }

    const memberIds = group.members.map((member) =>
      member.user.toString()
    );

    if (!memberIds.includes(String(paidBy))) {
      return res.status(400).json({
        message: "Payer must be a group member",
      });
    }

    const validParticipants = calculateSplits({
      amountPaise,
      splitType,
      participants,
    });

    if (
      validParticipants.some(
        (item) => !memberIds.includes(String(item.user))
      )
    ) {
      return res.status(400).json({
        message: "All participants must belong to this group",
      });
    }

    expense.title = title.trim();
    expense.description = description || "";
    expense.amountPaise = amountPaise;
    expense.paidBy = paidBy;
    expense.splitType = splitType;
    expense.participants = validParticipants;

    await expense.save();
    await reconcilePendingSettlements(group);

    const updatedExpense = await populateExpense(
      Expense.findById(expense._id)
    );

    return res.status(200).json({
      success: true,
      message: "Expense updated successfully",
      expense: updatedExpense,
    });
  } catch (error) {
    return res.status(error.statusCode || 400).json({
      message: error.message || "Failed to update expense",
    });
  }
};

const deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    const group = await getGroup(expense.group, req.user._id);

    const isCreator =
      expense.createdBy.toString() === req.user._id.toString();

    const isGroupCreator =
      group.createdBy.toString() === req.user._id.toString();

    if (!isCreator && !isGroupCreator) {
      return res.status(403).json({
        message: "You cannot delete this expense",
      });
    }

    await expense.deleteOne();
    await reconcilePendingSettlements(group);

    return res.status(200).json({
      success: true,
      message: "Expense deleted successfully",
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Failed to delete expense",
    });
  }
};

module.exports = {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
};
