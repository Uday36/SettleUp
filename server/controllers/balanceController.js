const mongoose = require("mongoose");
const Group = require("../models/Group");
const { getGroupFinancials } = require("../services/balanceService");
const {
  getGroupBalancesCacheKey,
  getCache,
  setCache,
} = require("../config/redis");

const isRemovedByUser = (group, userId) =>
  Array.isArray(group.removedBy) &&
  group.removedBy.some((id) => String(id?._id || id) === String(userId));

const isGroupMember = (group, userId) => {
  return (
    group.members.some((member) => {
      const memberId = member.user?._id || member.user;
      return String(memberId) === String(userId);
    }) && !isRemovedByUser(group, userId)
  );
};

const getGroupBalances = async (req, res) => {
  try {
    const { groupId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid group ID",
      });
    }

    const group = await Group.findById(groupId).populate(
      "members.user",
      "name email avatarUrl"
    );

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (!isGroupMember(group, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "You are not a member of this group",
      });
    }

    const cacheKey = getGroupBalancesCacheKey(groupId);
    const cachedFinancials = await getCache(cacheKey);

    if (cachedFinancials) {
      return res.status(200).json({
        success: true,
        data: cachedFinancials,
        cached: true,
      });
    }

    const financials = await getGroupFinancials(group);
    await setCache(cacheKey, financials, 60);

    return res.status(200).json({
      success: true,
      data: financials,
      cached: false,
    });
  } catch (error) {
    console.error("[GET GROUP BALANCES ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to calculate group balances",
    });
  }
};

module.exports = { getGroupBalances };