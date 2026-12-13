
const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const Group = require("../models/Group");
const { calculateSplits } = require("../services/expenseService");
const { reconcilePendingSettlements } = require("../services/balanceService");
const { invalidateGroupAndMembersCache } = require("../config/redis");
const {
  recordExpenseActivity,
  deleteExpenseActivity,
} = require("../services/activityService");

const isRemovedByUser = (group, userId) =>
  Array.isArray(group.removedBy) &&
  group.removedBy.some((id) => String(id._id || id) === String(userId));

const isMember = (group, userId) =>
  group.members.some((member) =>
    member.user._id
      ? member.user._id.toString() === userId.toString()
      : member.user.toString() === userId.toString()
  ) && !isRemovedByUser(group, userId);

const getActiveMemberIds = (group) =>
  group.members
    .map((member) => String(member.user?._id || member.user))
    .filter((id) => !isRemovedByUser(group, id));

const getGroup = async (groupId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(groupId)) {
    const error = new Error("Invalid group ID");
    error.statusCode = 400;
    throw error;
  }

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

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getExpenses = async (req, res) => {
  try {
    await getGroup(req.params.groupId, req.user._id);

    const query = { group: req.params.groupId };
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      query.$or = [{ title: pattern }, { description: pattern }];
    }

    const splitType =
      typeof req.query.splitType === "string" ? req.query.splitType.trim() : "";
    if (["equal", "exact", "percentage"].includes(splitType)) {
      query.splitType = splitType;
    }

    if (
      typeof req.query.paidBy === "string" &&
      mongoose.Types.ObjectId.isValid(req.query.paidBy)
    ) {
      query.paidBy = req.query.paidBy;
    }

    const hasPagination =
      req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    if (hasPagination) {
      const [expenses, total] = await Promise.all([
        populateExpense(
          Expense.find(query)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
        ).lean(),
        Expense.countDocuments(query),
      ]);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      return res.status(200).json({
        success: true,
        expenses,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasMore: page < totalPages,
        },
      });
    }

    const expenses = await populateExpense(
      Expense.find(query).sort({ createdAt: -1 })
    ).lean();

    return res.status(200).json({
      success: true,
      expenses,
      pagination: {
        page: 1,
        limit: expenses.length,
        total: expenses.length,
        totalPages: 1,
        hasMore: false,
      },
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
      req.body || {};

    if (typeof title !== "string" || !title.trim() || !paidBy || !splitType) {
      return res.status(400).json({
        message: "Title, payer and split type are required",
      });
    }

    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        message: "Invalid expense description",
      });
    }

    const memberIds = getActiveMemberIds(group);

    if (!memberIds.includes(String(paidBy))) {
      return res.status(400).json({
        message: "Payer must be an active group member",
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
        message: "All participants must be active members of this group",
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

    await reconcilePendingSettlements(group);
    await recordExpenseActivity(expense, group);
    await invalidateGroupAndMembersCache(group);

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
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid expense ID" });
    }

    const expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    const group = await getGroup(expense.group, req.user._id);

    const isCreator =
      expense.createdBy.toString() === req.user._id.toString();

    const isGroupCreator =
      group.createdBy.toString() === req.user._id.toString() ||
      group.members.some(
        (member) =>
          member.user.toString() === req.user._id.toString() &&
          member.role === "admin"
      );

    if (!isCreator && !isGroupCreator) {
      return res.status(403).json({
        message: "You cannot edit this expense",
      });
    }

    const { title, description, amountPaise, paidBy, splitType, participants } =
      req.body || {};

    if (typeof title !== "string" || !title.trim() || !paidBy || !splitType) {
      return res.status(400).json({
        message: "Title, payer and split type are required",
      });
    }

    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        message: "Invalid expense description",
      });
    }

    const memberIds = getActiveMemberIds(group);

    if (!memberIds.includes(String(paidBy))) {
      return res.status(400).json({
        message: "Payer must be an active group member",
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
        message: "All participants must be active members of this group",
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
    await recordExpenseActivity(expense, group);
    await invalidateGroupAndMembersCache(group);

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
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid expense ID" });
    }

    const expense = await Expense.findById(req.params.id);

    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    const group = await getGroup(expense.group, req.user._id);

    const isCreator =
      expense.createdBy.toString() === req.user._id.toString();

    const isGroupCreator =
      group.createdBy.toString() === req.user._id.toString() ||
      group.members.some(
        (member) =>
          member.user.toString() === req.user._id.toString() &&
          member.role === "admin"
      );

    if (!isCreator && !isGroupCreator) {
      return res.status(403).json({
        message: "You cannot delete this expense",
      });
    }

    await expense.deleteOne();
    await reconcilePendingSettlements(group);
    await deleteExpenseActivity(expense._id);
    await invalidateGroupAndMembersCache(group);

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
