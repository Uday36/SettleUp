
const mongoose = require("mongoose");
const Group = require("../models/Group");
const User = require("../models/User");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const {
  getUserGroupsCacheKey,
  getUserCacheVersion,
  getCache,
  setCache,
  invalidateGroupCache,
  invalidateUsersCache,
  invalidateGroupAndMembersCache,
} = require("../config/redis");
const { getGroupFinancials } = require("../services/balanceService");
const {
  recordGroupCreatedActivity,
  recordMemberJoinedActivity,
  updateGroupNameOnActivities,
  ensureUserActivitySynced,
} = require("../services/activityService");

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getRefId = (value) => String(value?._id || value || "");

const isRemovedByUser = (group, userId) =>
  Array.isArray(group.removedBy) &&
  group.removedBy.some((id) => getRefId(id) === String(userId));

const isActiveMember = (group, userId) =>
  group.members.some((member) => getRefId(member.user) === String(userId)) &&
  !isRemovedByUser(group, userId);

const isGroupAdmin = (group, userId) => {
  if (!isActiveMember(group, userId)) return false;
  if (group.createdBy.equals(userId)) return true;
  return group.members.some(
    (member) => member.user.equals(userId) && member.role === "admin"
  );
};

const getGroups = async (req, res) => {
  try {
    const query = {
      "members.user": req.user._id,
      removedBy: { $ne: req.user._id },
    };
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      query.$or = [{ name: pattern }, { description: pattern }];
    }

    const hasPagination =
      req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    const userIdStr = String(req.user._id);
    const cacheVersion = await getUserCacheVersion(userIdStr);
    const querySuffix = hasPagination
      ? `p${page}:l${limit}:s${search}`
      : `all:s${search}`;
    const cacheKey = cacheVersion
      ? getUserGroupsCacheKey(userIdStr, cacheVersion, querySuffix)
      : null;

    if (cacheKey) {
      const cached = await getCache(cacheKey);
      if (cached) {
        return res.status(200).json(cached);
      }
    }

    const baseQuery = Group.find(query)
      .select("name description createdBy members.user updatedAt")
      .sort({ updatedAt: -1 })
      .lean();

    if (hasPagination) {
      const [groups, total] = await Promise.all([
        baseQuery.skip((page - 1) * limit).limit(limit),
        Group.countDocuments(query),
      ]);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      const responsePayload = {
        groups,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasMore: page < totalPages,
        },
      };

      if (cacheKey) {
        await setCache(cacheKey, responsePayload, 60);
      }

      return res.status(200).json(responsePayload);
    }

    const groups = await baseQuery;
    const responsePayload = { groups };

    if (cacheKey) {
      await setCache(cacheKey, responsePayload, 60);
    }

    return res.status(200).json(responsePayload);
  } catch (error) {
    console.error("Get Groups Error:", error);

    return res.status(500).json({
      message: "Failed to fetch groups",
    });
  }
};

const createGroup = async (req, res) => {
  try {
    const { name, description } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Group name is required",
      });
    }

    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        message: "Invalid group description",
      });
    }

    const group = await Group.create({
      name: name.trim(),
      description: description?.trim() || "",
      createdBy: req.user._id,
      members: [
        {
          user: req.user._id,
          role: "admin",
        },
      ],
    });

    await recordGroupCreatedActivity(group);
    await invalidateUsersCache([req.user._id]);

    return res.status(201).json({
      message: "Group created successfully",
      group,
    });
  } catch (error) {
    console.error("Create Group Error:", error);

    return res.status(500).json({
      message: "Failed to create group",
    });
  }
};

const getGroupById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid group ID",
      });
    }

    const group = await Group.findById(req.params.id)
      .populate("createdBy", "name email avatarUrl")
      .populate("members.user", "name email avatarUrl");

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    const isMember = group.members.some(
      (member) =>
        member.user &&
        member.user._id.equals(req.user._id)
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not a member of this group",
      });
    }

    if (isRemovedByUser(group, req.user._id)) {
      return res.status(404).json({
        message: "Group has been removed from your account",
      });
    }

    return res.status(200).json({ group });
  } catch (error) {
    console.error("Get Group Error:", error);

    return res.status(400).json({
      message: "Unable to fetch group. Check the group ID.",
    });
  }
};

const updateGroup = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid group ID",
      });
    }

    const { name, description } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Group name is required",
      });
    }

    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        message: "Invalid group description",
      });
    }

    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only the group creator can update this group",
      });
    }

    group.name = name.trim();
    group.description = description?.trim() || "";

    await group.save();
    await updateGroupNameOnActivities(group._id, group.name);
    await invalidateGroupAndMembersCache(group);

    return res.status(200).json({
      message: "Group updated successfully",
      group,
    });
  } catch (error) {
    console.error("Update Group Error:", error);

    return res.status(400).json({
      message: "Unable to update group",
    });
  }
};

const deleteGroup = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid group ID",
      });
    }

    const group = await Group.findById(req.params.id).populate(
      "members.user",
      "name email avatarUrl"
    );

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    const isMember = group.members.some(
      (member) => getRefId(member.user) === String(req.user._id)
    );

    if (!isMember) {
      return res.status(403).json({
        message: "Only group members can remove this group",
      });
    }

    if (isRemovedByUser(group, req.user._id)) {
      return res.status(404).json({
        message: "Group has already been removed from your account",
      });
    }

    const financials = await getGroupFinancials(group);

    if (financials.summary.pendingSettlementCount > 0) {
      return res.status(400).json({
        message:
          "Complete or cancel all pending settlements before removing this group",
      });
    }

    const hasUnsettledBalances = financials.members.some(
      (member) => member.netBalancePaise !== 0
    );

    if (hasUnsettledBalances) {
      return res.status(400).json({
        message:
          "All group settlements must be completed before removing this group",
      });
    }

    const allMemberIds = group.members
      .map((member) => getRefId(member.user))
      .filter(Boolean);

    // Ensure recent financial history is persisted in Activity before detaching or cleaning up
    await ensureUserActivitySynced(req.user._id);

    group.removedBy = group.removedBy || [];
    if (!isRemovedByUser(group, req.user._id)) {
      group.removedBy.push(req.user._id);
    }

    const activeMembers = group.members.filter(
      (member) => !isRemovedByUser(group, getRefId(member.user))
    );

    if (activeMembers.length === 0) {
      await Promise.all(
        allMemberIds.map((memberId) => ensureUserActivitySynced(memberId))
      );
      await Settlement.deleteMany({ group: group._id });
      await Expense.deleteMany({ group: group._id });
      await group.deleteOne();
      await Promise.all([
        invalidateGroupCache(group._id),
        invalidateUsersCache(allMemberIds),
      ]);
    } else {
      const hasRemainingAdmin = activeMembers.some(
        (member) => member.role === "admin"
      );
      if (!hasRemainingAdmin) {
        activeMembers[0].role = "admin";
      }

      await group.save();
      await Promise.all([
        invalidateGroupCache(group._id),
        invalidateUsersCache(allMemberIds),
      ]);
    }

    return res.status(200).json({
      message: "Group removed successfully",
    });
  } catch (error) {
    console.error("Delete Group Error:", error);

    return res.status(400).json({
      message: "Unable to remove group",
    });
  }
};

const addMember = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid group ID",
      });
    }

    const { email } = req.body || {};

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        message: "Member email is required",
      });
    }

    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only the group creator can add members",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(404).json({
        message: "No registered user found with this email",
      });
    }

    const alreadyMember = group.members.some(
      (member) => member.user.equals(user._id)
    );

    if (alreadyMember) {
      if (!isRemovedByUser(group, user._id)) {
        return res.status(409).json({
          message: "User is already a group member",
        });
      }

      group.removedBy = (group.removedBy || []).filter(
        (id) => !id.equals(user._id)
      );
      await group.save();
      await recordMemberJoinedActivity(group, user._id);
      await invalidateGroupAndMembersCache(group);
      await group.populate("members.user", "name email avatarUrl");

      return res.status(200).json({
        message: "Member restored to group successfully",
        group,
      });
    }

    group.members.push({
      user: user._id,
      role: "member",
    });

    await group.save();
    await recordMemberJoinedActivity(group, user._id);
    await invalidateGroupAndMembersCache(group);

    await group.populate("members.user", "name email avatarUrl");

    return res.status(200).json({
      message: "Member added successfully",
      group,
    });
  } catch (error) {
    console.error("Add Member Error:", error);

    return res.status(400).json({
      message: "Unable to add member",
    });
  }
};

const removeMember = async (req, res) => {
  try {
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.userId)
    ) {
      return res.status(400).json({
        message: "Invalid group or member ID",
      });
    }

    const group = await Group.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        message: "Group not found",
      });
    }

    if (!isGroupAdmin(group, req.user._id)) {
      return res.status(403).json({
        message: "Only the group creator can remove members",
      });
    }

    const memberId = req.params.userId;

    if (group.createdBy.equals(memberId)) {
      return res.status(400).json({
        message: "Group creator cannot be removed",
      });
    }

    const memberIndex = group.members.findIndex(
      (member) => member.user.equals(memberId)
    );

    if (memberIndex === -1) {
      return res.status(404).json({
        message: "Member not found in this group",
      });
    }

    const hasExpenseHistory = await Expense.exists({
      group: group._id,
      $or: [
        { paidBy: memberId },
        { "participants.user": memberId },
      ],
    });

    if (hasExpenseHistory) {
      return res.status(400).json({
        message:
          "This member has expense history and cannot be removed",
      });
    }

    const hasSettlementHistory = await Settlement.exists({
      group: group._id,
      $or: [
        { from: memberId },
        { to: memberId },
        { createdBy: memberId },
      ],
    });

    if (hasSettlementHistory) {
      return res.status(400).json({
        message:
          "This member has settlement history and cannot be removed",
      });
    }

    const removedMemberId = group.members[memberIndex].user;
    group.members.splice(memberIndex, 1);

    await group.save();
    await invalidateGroupAndMembersCache(group);
    await invalidateUsersCache([removedMemberId]);

    return res.status(200).json({
      message: "Member removed successfully",
    });
  } catch (error) {
    console.error("Remove Member Error:", error);

    return res.status(400).json({
      message: "Unable to remove member",
    });
  }
};

module.exports = {
  getGroups,
  createGroup,
  getGroupById,
  updateGroup,
  deleteGroup,
  addMember,
  removeMember,
};
