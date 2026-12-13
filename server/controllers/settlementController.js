const mongoose = require("mongoose");
const Group = require("../models/Group");
const Settlement = require("../models/Settlement");
const { getGroupFinancials } = require("../services/balanceService");
const {
  invalidateGroupCache,
  invalidateGroupAndMembersCache,
  invalidateUsersCache,
} = require("../config/redis");
const { recordSettlementActivity } = require("../services/activityService");

const getId = (value) => String(value?._id || value);

const isRemovedByUser = (group, userId) =>
  Array.isArray(group.removedBy) &&
  group.removedBy.some((id) => getId(id) === String(userId));

const isGroupMember = (group, userId) => {
  return (
    group.members.some(
      (member) => getId(member.user) === String(userId)
    ) && !isRemovedByUser(group, userId)
  );
};

const getAccessibleGroup = async (groupId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(groupId)) {
    return { error: "Invalid group ID", status: 400 };
  }

  const group = await Group.findById(groupId);

  if (!group) {
    return { error: "Group not found", status: 404 };
  }

  if (!isGroupMember(group, userId)) {
    return {
      error: "You are not a member of this group",
      status: 403,
    };
  }

  return { group };
};

const getGroupSettlements = async (req, res) => {
  try {
    const result = await getAccessibleGroup(
      req.params.groupId,
      req.user._id
    );

    if (result.error) {
      return res.status(result.status).json({
        success: false,
        message: result.error,
      });
    }

    const query = { group: result.group._id };
    const statusFilter =
      typeof req.query.status === "string" ? req.query.status.trim() : "";

    if (["pending", "completed", "cancelled"].includes(statusFilter)) {
      query.status = statusFilter;
    }

    const hasPagination =
      req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    const baseQuery = Settlement.find(query)
      .populate("from", "name email avatarUrl")
      .populate("to", "name email avatarUrl")
      .populate("createdBy", "name email avatarUrl")
      .sort({ createdAt: -1 })
      .lean();

    if (hasPagination) {
      const [settlements, total] = await Promise.all([
        baseQuery.skip((page - 1) * limit).limit(limit),
        Settlement.countDocuments(query),
      ]);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      return res.status(200).json({
        success: true,
        data: settlements,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasMore: page < totalPages,
        },
      });
    }

    const settlements = await baseQuery;

    return res.status(200).json({
      success: true,
      data: settlements,
      pagination: {
        page: 1,
        limit: settlements.length,
        total: settlements.length,
        totalPages: 1,
        hasMore: false,
      },
    });
  } catch (error) {
    console.error("[GET SETTLEMENTS ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load settlements",
    });
  }
};

const createSettlement = async (req, res) => {
  try {
    const { to, amountPaise } = req.body;

    const result = await getAccessibleGroup(
      req.params.groupId,
      req.user._id
    );

    if (result.error) {
      return res.status(result.status).json({
        success: false,
        message: result.error,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(to)) {
      return res.status(400).json({
        success: false,
        message: "Select a valid receiving member",
      });
    }

    if (
      !Number.isSafeInteger(amountPaise) ||
      amountPaise <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid settlement amount in paise",
      });
    }

    const fromId = String(req.user._id);
    const toId = String(to);

    if (fromId === toId) {
      return res.status(400).json({
        success: false,
        message: "You cannot send a settlement to yourself",
      });
    }

    if (!isGroupMember(result.group, toId)) {
      return res.status(400).json({
        success: false,
        message: "Receiving member is not part of this group",
      });
    }

    const financials = await getGroupFinancials(result.group);

    const sender = financials.members.find(
      (member) => member.userId === fromId
    );

    const receiver = financials.members.find(
      (member) => member.userId === toId
    );

    if (
      !sender ||
      !receiver ||
      sender.netBalancePaise >= 0 ||
      receiver.netBalancePaise <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "This payment does not match the current group balances",
      });
    }

    const pendingSettlements = await Settlement.find({
      group: result.group._id,
      status: "pending",
    });

    const hasExistingPairPending = pendingSettlements.some(
      (item) => getId(item.from) === fromId && getId(item.to) === toId
    );

    if (hasExistingPairPending) {
      return res.status(400).json({
        success: false,
        message: "A pending payment request to this member already exists",
      });
    }

    const pendingOutgoing = pendingSettlements
      .filter((item) => getId(item.from) === fromId)
      .reduce((total, item) => total + item.amountPaise, 0);

    const pendingIncoming = pendingSettlements
      .filter((item) => getId(item.to) === toId)
      .reduce((total, item) => total + item.amountPaise, 0);

    const senderRemaining =
      Math.abs(sender.netBalancePaise) - pendingOutgoing;

    const receiverRemaining =
      receiver.netBalancePaise - pendingIncoming;

    const maximumAllowed = Math.min(
      senderRemaining,
      receiverRemaining
    );

    if (maximumAllowed <= 0 || amountPaise > maximumAllowed) {
      return res.status(400).json({
        success: false,
        message: "Amount exceeds the remaining settlement balance",
        maximumAllowedPaise: Math.max(0, maximumAllowed),
      });
    }

    const settlement = await Settlement.create({
      group: result.group._id,
      from: fromId,
      to: toId,
      amountPaise,
      createdBy: fromId,
    });

    await recordSettlementActivity(settlement, result.group);
    await invalidateGroupAndMembersCache(result.group);

    const populatedSettlement = await Settlement.findById(
      settlement._id
    )
      .populate("from", "name email avatarUrl")
      .populate("to", "name email avatarUrl")
      .populate("createdBy", "name email avatarUrl");

    return res.status(201).json({
      success: true,
      message: "Settlement request created",
      data: populatedSettlement,
    });
  } catch (error) {
    console.error("[CREATE SETTLEMENT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create settlement",
    });
  }
};

const confirmSettlement = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid settlement ID",
      });
    }

    const settlement = await Settlement.findById(req.params.id);

    if (!settlement) {
      return res.status(404).json({
        success: false,
        message: "Settlement not found",
      });
    }

    if (getId(settlement.to) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only the receiving member can confirm this payment",
      });
    }

    if (settlement.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This settlement is no longer pending",
      });
    }

    const group = await Group.findById(settlement.group);
    const fromId = getId(settlement.from);
    const toId = getId(settlement.to);

    if (
      !group ||
      !isGroupMember(group, fromId) ||
      !isGroupMember(group, toId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Both members must belong to this group to confirm payment",
      });
    }

    const financials = await getGroupFinancials(group);
    const sender = financials.members.find((member) => member.userId === fromId);
    const receiver = financials.members.find((member) => member.userId === toId);

    const maximumValidAmount =
      sender && receiver && sender.netBalancePaise < 0 && receiver.netBalancePaise > 0
        ? Math.min(Math.abs(sender.netBalancePaise), receiver.netBalancePaise)
        : 0;

    if (settlement.amountPaise > maximumValidAmount) {
      return res.status(400).json({
        success: false,
        message: "This settlement no longer matches the current group balances",
      });
    }

    const confirmedSettlement = await Settlement.findOneAndUpdate(
      { _id: settlement._id, status: "pending" },
      { $set: { status: "completed", confirmedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (!confirmedSettlement) {
      return res.status(400).json({
        success: false,
        message: "This settlement is no longer pending",
      });
    }

    await recordSettlementActivity(confirmedSettlement, group);
    await invalidateGroupAndMembersCache(group);

    const updatedSettlement = await Settlement.findById(
      confirmedSettlement._id
    )
      .populate("from", "name email avatarUrl")
      .populate("to", "name email avatarUrl")
      .populate("createdBy", "name email avatarUrl");

    return res.status(200).json({
      success: true,
      message: "Payment confirmed successfully",
      data: updatedSettlement,
    });
  } catch (error) {
    console.error("[CONFIRM SETTLEMENT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to confirm settlement",
    });
  }
};

const cancelSettlement = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid settlement ID",
      });
    }

    const settlement = await Settlement.findById(req.params.id);

    if (!settlement) {
      return res.status(404).json({
        success: false,
        message: "Settlement not found",
      });
    }

    if (getId(settlement.from) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Only the sender can cancel this settlement",
      });
    }

    if (settlement.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending settlements can be cancelled",
      });
    }

    settlement.status = "cancelled";
    await settlement.save();
    await recordSettlementActivity(settlement, null);
    await Promise.all([
      invalidateGroupCache(settlement.group),
      invalidateUsersCache([
        getId(settlement.from),
        getId(settlement.to),
        getId(settlement.createdBy),
      ]),
    ]);

    return res.status(200).json({
      success: true,
      message: "Settlement cancelled",
    });
  } catch (error) {
    console.error("[CANCEL SETTLEMENT ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel settlement",
    });
  }
};

module.exports = {
  getGroupSettlements,
  createSettlement,
  confirmSettlement,
  cancelSettlement,
};