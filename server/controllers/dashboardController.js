const Group = require("../models/Group");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const User = require("../models/User");

const pickUserSummary = (user) => {
  if (!user) return null;
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || "",
  };
};

const getDashboardSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    const userIdStr = String(userId);

    const [groups, userPrefs] = await Promise.all([
      Group.find({
        "members.user": userId,
      })
        .select("name description createdBy members createdAt updatedAt")
        .populate("createdBy", "name email avatarUrl")
        .populate("members.user", "name email avatarUrl")
        .sort({ updatedAt: -1 }),
      User.findById(userId).select("+dismissedActivityIds +activityClearedAt"),
    ]);

    const groupIds = groups.map((group) => group._id);

    const [allExpenses, allSettlements, recentExpenses, recentSettlements] =
      await Promise.all([
        Expense.find({ group: { $in: groupIds } }).select(
          "amountPaise paidBy participants.user participants.amountPaise"
        ),
        Settlement.find({
          group: { $in: groupIds },
          status: { $in: ["pending", "completed"] },
        }).select("from to amountPaise status"),
        // Scope recent expenses strictly to those involving this user
        Expense.find({
          group: { $in: groupIds },
          $or: [
            { createdBy: userId },
            { paidBy: userId },
            { "participants.user": userId },
          ],
        })
          .populate("group", "name")
          .populate("paidBy", "name email avatarUrl")
          .populate("createdBy", "name email avatarUrl")
          .sort({ createdAt: -1 })
          .limit(30),
        // Scope recent settlements strictly to those involving this user
        Settlement.find({
          group: { $in: groupIds },
          $or: [{ from: userId }, { to: userId }, { createdBy: userId }],
        })
          .populate("group", "name")
          .populate("from", "name email avatarUrl")
          .populate("to", "name email avatarUrl")
          .populate("createdBy", "name email avatarUrl")
          .sort({ updatedAt: -1 })
          .limit(30),
      ]);

    let totalGroupSpendingPaise = 0;
    let paidByMePaise = 0;
    let mySharePaise = 0;

    for (const expense of allExpenses) {
      totalGroupSpendingPaise += expense.amountPaise;

      if (String(expense.paidBy) === userIdStr) {
        paidByMePaise += expense.amountPaise;
      }

      for (const participant of expense.participants) {
        if (String(participant.user) === userIdStr) {
          mySharePaise += participant.amountPaise;
        }
      }
    }

    let sentSettlementsPaise = 0;
    let receivedSettlementsPaise = 0;

    for (const settlement of allSettlements) {
      if (settlement.status !== "completed") continue;

      if (String(settlement.from) === userIdStr) {
        sentSettlementsPaise += settlement.amountPaise;
      }

      if (String(settlement.to) === userIdStr) {
        receivedSettlementsPaise += settlement.amountPaise;
      }
    }

    const netBalancePaise =
      paidByMePaise -
      mySharePaise +
      sentSettlementsPaise -
      receivedSettlementsPaise;

    const pendingPayments = allSettlements.filter(
      (settlement) => settlement.status === "pending"
    ).length;

    const activities = [];

    for (const expense of recentExpenses) {
      activities.push({
        id: `expense-${expense._id}`,
        type: "expense",
        title: expense.title,
        amountPaise: expense.amountPaise,
        splitType: expense.splitType,
        group: expense.group
          ? { _id: expense.group._id, name: expense.group.name }
          : null,
        actor: pickUserSummary(expense.createdBy || expense.paidBy),
        paidBy: pickUserSummary(expense.paidBy),
        createdAt: expense.createdAt,
      });
    }

    for (const settlement of recentSettlements) {
      const eventDate =
        settlement.status === "completed" && settlement.confirmedAt
          ? settlement.confirmedAt
          : settlement.updatedAt || settlement.createdAt;

      activities.push({
        id: `settlement-${settlement._id}`,
        type: "settlement",
        status: settlement.status,
        amountPaise: settlement.amountPaise,
        group: settlement.group
          ? { _id: settlement.group._id, name: settlement.group.name }
          : null,
        actor: pickUserSummary(
          settlement.status === "completed" ? settlement.to : settlement.from
        ),
        from: pickUserSummary(settlement.from),
        to: pickUserSummary(settlement.to),
        createdAt: eventDate,
      });
    }

    for (const group of groups) {
      const creatorId = String(group.createdBy?._id || group.createdBy || "");

      if (creatorId === userIdStr) {
        activities.push({
          id: `group-${group._id}`,
          type: "group_created",
          group: { _id: group._id, name: group.name },
          actor: pickUserSummary(group.createdBy),
          createdAt: group.createdAt,
        });
      }

      for (const member of group.members || []) {
        const memberUser = member.user;
        if (!memberUser) continue;
        if (String(memberUser._id) !== userIdStr) continue;
        if (String(memberUser._id) === creatorId) continue;

        activities.push({
          id: `member-${group._id}-${memberUser._id}`,
          type: "member_joined",
          group: { _id: group._id, name: group.name },
          actor: pickUserSummary(memberUser),
          createdAt: member.joinedAt || group.createdAt,
        });
      }
    }

    const dismissedSet = new Set(userPrefs?.dismissedActivityIds || []);
    const clearedAtMs = userPrefs?.activityClearedAt
      ? new Date(userPrefs.activityClearedAt).getTime()
      : 0;

    const visibleActivities = activities.filter((item) => {
      if (dismissedSet.has(item.id)) return false;
      const itemMs = new Date(item.createdAt).getTime();
      if (clearedAtMs && itemMs <= clearedAtMs) return false;
      return true;
    });

    visibleActivities.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const recentActivity = visibleActivities.slice(0, 12);

    const groupSummaries = groups.map((group) => ({
      _id: group._id,
      name: group.name,
      description: group.description,
      updatedAt: group.updatedAt,
    }));

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          groupCount: groups.length,
          expenseCount: allExpenses.length,
          totalGroupSpendingPaise,
          paidByMePaise,
          mySharePaise,
          netBalancePaise,
          pendingPayments,
        },
        groups: groupSummaries,
        recentActivity,
      },
    });
  } catch (error) {
    console.error("[DASHBOARD SUMMARY ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load dashboard",
    });
  }
};

const dismissDashboardActivity = async (req, res) => {
  try {
    const { activityId, all } = req.body || {};

    if (all === true) {
      await User.findByIdAndUpdate(req.user._id, {
        $set: {
          activityClearedAt: new Date(),
          dismissedActivityIds: [],
        },
      });

      return res.status(200).json({
        success: true,
        message: "All recent activity cleared",
      });
    }

    if (typeof activityId !== "string" || !activityId.trim()) {
      return res.status(400).json({
        success: false,
        message: "Activity ID is required",
      });
    }

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: {
        dismissedActivityIds: activityId.trim(),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Activity dismissed",
    });
  } catch (error) {
    console.error("[DISMISS ACTIVITY ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update recent activity",
    });
  }
};

module.exports = {
  getDashboardSummary,
  dismissDashboardActivity,
};
