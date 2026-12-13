const Activity = require("../models/Activity");
const Expense = require("../models/Expense");
const Group = require("../models/Group");
const Settlement = require("../models/Settlement");
const User = require("../models/User");

const ACTIVITY_RETENTION_DAYS = 90;
const ACTIVITY_RETENTION_MS = ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000;
const CLEANUP_THROTTLE_MS = 15 * 60 * 1000;

let lastCleanupAt = 0;

const getActivityCutoffDate = (now = Date.now()) =>
  new Date(now - ACTIVITY_RETENTION_MS);

const toId = (value) => {
  if (!value) return null;
  return String(value._id || value);
};

const pickUserSummary = (user) => {
  if (!user || typeof user !== "object" || !user._id) return null;
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || "",
  };
};

const cleanupExpiredActivities = async () => {
  const cutoff = getActivityCutoffDate();
  const result = await Activity.deleteMany({ createdAt: { $lt: cutoff } });
  lastCleanupAt = Date.now();
  return result.deletedCount || 0;
};

const scheduleExpiredActivityCleanup = () => {
  if (Date.now() - lastCleanupAt < CLEANUP_THROTTLE_MS) return;
  lastCleanupAt = Date.now();
  cleanupExpiredActivities().catch(() => {});
};

const upsertForUsers = async (userIds, sourceKey, docFields) => {
  const uniqueIds = [...new Set(userIds.map(toId).filter(Boolean))];
  if (uniqueIds.length === 0) return;

  const eventDate = docFields.createdAt ? new Date(docFields.createdAt) : new Date();
  if (eventDate < getActivityCutoffDate()) return;

  const ops = uniqueIds.map((userId) => ({
    updateOne: {
      filter: { user: userId, sourceKey },
      update: {
        $set: {
          ...docFields,
          user: userId,
          sourceKey,
          createdAt: eventDate,
        },
      },
      upsert: true,
    },
  }));

  await Activity.bulkWrite(ops, { ordered: false });
};

const recordExpenseActivity = async (expense, group) => {
  if (!expense) return;
  const sourceKey = `expense-${expense._id}`;
  const involvedIds = [
    expense.createdBy,
    expense.paidBy,
    ...(expense.participants || []).map((p) => p.user),
  ]
    .map(toId)
    .filter(Boolean);

  const uniqueSet = [...new Set(involvedIds)];

  // Remove feed entries for users who were removed from an edited expense
  await Activity.deleteMany({
    sourceKey,
    user: { $nin: uniqueSet },
  });

  await upsertForUsers(uniqueSet, sourceKey, {
    type: "expense",
    status: null,
    title: expense.title || "",
    amountPaise: expense.amountPaise,
    splitType: expense.splitType || "",
    group: group?._id || expense.group || null,
    groupName: group?.name || "",
    actor: toId(expense.createdBy) || toId(expense.paidBy),
    paidBy: toId(expense.paidBy),
    from: null,
    to: null,
    createdAt: expense.createdAt || new Date(),
  });
};

const deleteExpenseActivity = async (expenseId) => {
  if (!expenseId) return;
  await Activity.deleteMany({ sourceKey: `expense-${expenseId}` });
};

const recordSettlementActivity = async (settlement, group) => {
  if (!settlement) return;
  const sourceKey = `settlement-${settlement._id}`;
  const involvedIds = [settlement.from, settlement.to, settlement.createdBy];
  const eventDate =
    settlement.status === "completed" && settlement.confirmedAt
      ? settlement.confirmedAt
      : settlement.updatedAt || settlement.createdAt || new Date();

  await upsertForUsers(involvedIds, sourceKey, {
    type: "settlement",
    status: settlement.status || "pending",
    title: "",
    amountPaise: settlement.amountPaise,
    splitType: "",
    group: group?._id || settlement.group || null,
    ...(group?.name !== undefined ? { groupName: group.name } : {}),
    actor:
      settlement.status === "completed"
        ? toId(settlement.to)
        : toId(settlement.from),
    paidBy: null,
    from: toId(settlement.from),
    to: toId(settlement.to),
    createdAt: eventDate,
  });
};

const recordGroupCreatedActivity = async (group) => {
  if (!group) return;
  await upsertForUsers([group.createdBy], `group-${group._id}`, {
    type: "group_created",
    status: null,
    title: "",
    amountPaise: null,
    splitType: "",
    group: group._id,
    groupName: group.name || "",
    actor: toId(group.createdBy),
    paidBy: null,
    from: null,
    to: null,
    createdAt: group.createdAt || new Date(),
  });
};

const recordMemberJoinedActivity = async (group, memberUserId) => {
  if (!group || !memberUserId) return;
  const uid = toId(memberUserId);
  await upsertForUsers([uid], `member-${group._id}-${uid}`, {
    type: "member_joined",
    status: null,
    title: "",
    amountPaise: null,
    splitType: "",
    group: group._id,
    groupName: group.name || "",
    actor: uid,
    paidBy: null,
    from: null,
    to: null,
    createdAt: new Date(),
  });
};

const updateGroupNameOnActivities = async (groupId, name) => {
  if (!groupId || typeof name !== "string") return;
  await Activity.updateMany({ group: groupId }, { $set: { groupName: name } });
};

const deleteGroupActivities = async (groupId) => {
  if (!groupId) return;
  await Activity.deleteMany({ group: groupId });
};

const ensureUserActivitySynced = async (userId) => {
  const userPrefs = await User.findById(userId)
    .select("+activityBackfilled")
    .lean();

  if (!userPrefs || userPrefs.activityBackfilled) return;

  const cutoff = getActivityCutoffDate();
  const userIdStr = String(userId);

  const groups = await Group.find({ "members.user": userId })
    .select("name createdBy members.user members.joinedAt createdAt")
    .lean();

  const groupIds = groups.map((g) => g._id);
  const groupNameMap = new Map(groups.map((g) => [String(g._id), g.name]));

  const ops = [];

  for (const group of groups) {
    const creatorId = toId(group.createdBy);
    if (creatorId === userIdStr && new Date(group.createdAt) >= cutoff) {
      const sourceKey = `group-${group._id}`;
      ops.push({
        updateOne: {
          filter: { user: userId, sourceKey },
          update: {
            $setOnInsert: {
              user: userId,
              sourceKey,
              type: "group_created",
              group: group._id,
              groupName: group.name || "",
              actor: userId,
              createdAt: group.createdAt,
            },
          },
          upsert: true,
        },
      });
    }

    for (const member of group.members || []) {
      const memberId = toId(member.user);
      const joinedAt = member.joinedAt || group.createdAt;
      if (
        memberId === userIdStr &&
        memberId !== creatorId &&
        new Date(joinedAt) >= cutoff
      ) {
        const sourceKey = `member-${group._id}-${memberId}`;
        ops.push({
          updateOne: {
            filter: { user: userId, sourceKey },
            update: {
              $setOnInsert: {
                user: userId,
                sourceKey,
                type: "member_joined",
                group: group._id,
                groupName: group.name || "",
                actor: userId,
                createdAt: joinedAt,
              },
            },
            upsert: true,
          },
        });
      }
    }
  }

  if (groupIds.length > 0) {
    const [recentExpenses, recentSettlements] = await Promise.all([
      Expense.find({
        group: { $in: groupIds },
        createdAt: { $gte: cutoff },
        $or: [
          { createdBy: userId },
          { paidBy: userId },
          { "participants.user": userId },
        ],
      })
        .select("title amountPaise splitType group paidBy createdBy createdAt")
        .lean(),
      Settlement.find({
        group: { $in: groupIds },
        updatedAt: { $gte: cutoff },
        $or: [{ from: userId }, { to: userId }, { createdBy: userId }],
      })
        .select("status amountPaise group from to confirmedAt createdAt updatedAt")
        .lean(),
    ]);

    for (const expense of recentExpenses) {
      const sourceKey = `expense-${expense._id}`;
      ops.push({
        updateOne: {
          filter: { user: userId, sourceKey },
          update: {
            $setOnInsert: {
              user: userId,
              sourceKey,
              type: "expense",
              title: expense.title || "",
              amountPaise: expense.amountPaise,
              splitType: expense.splitType || "",
              group: expense.group || null,
              groupName: groupNameMap.get(String(expense.group)) || "",
              actor: expense.createdBy || expense.paidBy || null,
              paidBy: expense.paidBy || null,
              createdAt: expense.createdAt,
            },
          },
          upsert: true,
        },
      });
    }

    for (const settlement of recentSettlements) {
      const eventDate =
        settlement.status === "completed" && settlement.confirmedAt
          ? settlement.confirmedAt
          : settlement.updatedAt || settlement.createdAt;
      if (new Date(eventDate) < cutoff) continue;

      const sourceKey = `settlement-${settlement._id}`;
      ops.push({
        updateOne: {
          filter: { user: userId, sourceKey },
          update: {
            $setOnInsert: {
              user: userId,
              sourceKey,
              type: "settlement",
              status: settlement.status,
              amountPaise: settlement.amountPaise,
              group: settlement.group || null,
              groupName: groupNameMap.get(String(settlement.group)) || "",
              actor:
                settlement.status === "completed"
                  ? settlement.to
                  : settlement.from,
              from: settlement.from || null,
              to: settlement.to || null,
              createdAt: eventDate,
            },
          },
          upsert: true,
        },
      });
    }
  }

  if (ops.length > 0) {
    await Activity.bulkWrite(ops, { ordered: false });
  }

  await User.updateOne(
    { _id: userId },
    { $set: { activityBackfilled: true } }
  );
};

const formatActivityDoc = (doc, userId) => {
  const removedByUser =
    !doc.group ||
    (Array.isArray(doc.group.removedBy) &&
      doc.group.removedBy.some((id) => String(id) === String(userId)));

  const groupLabel = doc.group?.name || doc.groupName;

  return {
    id: String(doc._id),
    type: doc.type,
    status: doc.status || undefined,
    title: doc.title || undefined,
    amountPaise: doc.amountPaise ?? undefined,
    splitType: doc.splitType || undefined,
    group: removedByUser
      ? groupLabel
        ? { _id: null, name: groupLabel }
        : null
      : { _id: doc.group._id || doc.group, name: groupLabel },
    actor: pickUserSummary(doc.actor),
    paidBy: pickUserSummary(doc.paidBy),
    from: pickUserSummary(doc.from),
    to: pickUserSummary(doc.to),
    createdAt: doc.createdAt,
  };
};

const queryUserActivities = async (userId, { page = 1, limit = 20 } = {}) => {
  await ensureUserActivitySynced(userId);
  scheduleExpiredActivityCleanup();

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));
  const cutoff = getActivityCutoffDate();

  const query = {
    user: userId,
    createdAt: { $gte: cutoff },
  };

  const [docs, total] = await Promise.all([
    Activity.find(query)
      .populate("group", "name removedBy")
      .populate("actor", "name email avatarUrl")
      .populate("paidBy", "name email avatarUrl")
      .populate("from", "name email avatarUrl")
      .populate("to", "name email avatarUrl")
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    Activity.countDocuments(query),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / safeLimit));

  return {
    activities: docs.map((doc) => formatActivityDoc(doc, userId)),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasMore: safePage < totalPages,
    },
  };
};

module.exports = {
  ACTIVITY_RETENTION_DAYS,
  ACTIVITY_RETENTION_MS,
  getActivityCutoffDate,
  cleanupExpiredActivities,
  recordExpenseActivity,
  deleteExpenseActivity,
  recordSettlementActivity,
  recordGroupCreatedActivity,
  recordMemberJoinedActivity,
  updateGroupNameOnActivities,
  deleteGroupActivities,
  ensureUserActivitySynced,
  queryUserActivities,
};
