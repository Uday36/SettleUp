const Group = require("../models/Group");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const {
  getUserDashboardCacheKey,
  getUserActivityCacheKey,
  getUserCacheVersion,
  getCache,
  setCache,
} = require("../config/redis");
const { queryUserActivities } = require("../services/activityService");

const OVERVIEW_ACTIVITY_LIMIT = 5;
const ACTIVITY_PAGE_LIMIT = 20;

const computeGroupFinancialStats = (
  expensePaidByMePaise,
  mySharePaise,
  sentSettlementsPaise,
  receivedSettlementsPaise
) => {
  const rawBalancePaise = expensePaidByMePaise - mySharePaise;

  if (rawBalancePaise < 0) {
    const appliedSentPaise = Math.min(
      sentSettlementsPaise,
      Math.abs(rawBalancePaise)
    );
    return {
      paidByMePaise: expensePaidByMePaise + appliedSentPaise,
      netBalancePaise: rawBalancePaise + appliedSentPaise,
      settledAmountPaise: appliedSentPaise,
    };
  }

  if (rawBalancePaise > 0) {
    const appliedReceivedPaise = Math.min(
      receivedSettlementsPaise,
      rawBalancePaise
    );
    return {
      paidByMePaise: expensePaidByMePaise - appliedReceivedPaise,
      netBalancePaise: rawBalancePaise - appliedReceivedPaise,
      settledAmountPaise: appliedReceivedPaise,
    };
  }

  return {
    paidByMePaise: expensePaidByMePaise,
    netBalancePaise: 0,
    settledAmountPaise: 0,
  };
};

const getDashboardSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    const userIdStr = String(userId);

    const cacheVersion = await getUserCacheVersion(userIdStr);
    const cacheKey = cacheVersion
      ? getUserDashboardCacheKey(userIdStr, cacheVersion)
      : null;

    if (cacheKey) {
      const cached = await getCache(cacheKey);
      if (cached) {
        return res.status(200).json({
          success: true,
          data: cached,
          cached: true,
        });
      }
    }

    const [groups, activityResult] = await Promise.all([
      Group.find({
        "members.user": userId,
        removedBy: { $ne: userId },
      })
        .select("name description updatedAt")
        .sort({ updatedAt: -1 })
        .lean(),
      queryUserActivities(userId, { page: 1, limit: OVERVIEW_ACTIVITY_LIMIT }),
    ]);

    const groupIds = groups.map((group) => group._id);
    const expenseByGroup = new Map();
    const settlementByGroup = new Map();

    if (groupIds.length > 0) {
      const [expenseAgg, settlementAgg] = await Promise.all([
        Expense.aggregate([
          { $match: { group: { $in: groupIds } } },
          {
            $project: {
              group: 1,
              amountPaise: 1,
              paidBy: 1,
              myShare: {
                $sum: {
                  $map: {
                    input: {
                      $filter: {
                        input: "$participants",
                        as: "p",
                        cond: { $eq: ["$$p.user", userId] },
                      },
                    },
                    as: "m",
                    in: "$$m.amountPaise",
                  },
                },
              },
            },
          },
          {
            $group: {
              _id: "$group",
              expenseCount: { $sum: 1 },
              totalGroupSpendingPaise: { $sum: "$amountPaise" },
              paidByMePaise: {
                $sum: {
                  $cond: [{ $eq: ["$paidBy", userId] }, "$amountPaise", 0],
                },
              },
              mySharePaise: { $sum: "$myShare" },
            },
          },
        ]),
        Settlement.aggregate([
          {
            $match: {
              group: { $in: groupIds },
              status: { $in: ["pending", "completed"] },
            },
          },
          {
            $group: {
              _id: "$group",
              pendingPayments: {
                $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
              },
              sentSettlementsPaise: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$status", "completed"] },
                        { $eq: ["$from", userId] },
                      ],
                    },
                    "$amountPaise",
                    0,
                  ],
                },
              },
              receivedSettlementsPaise: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$status", "completed"] },
                        { $eq: ["$to", userId] },
                      ],
                    },
                    "$amountPaise",
                    0,
                  ],
                },
              },
            },
          },
        ]),
      ]);

      for (const row of expenseAgg) {
        expenseByGroup.set(String(row._id), row);
      }

      for (const row of settlementAgg) {
        settlementByGroup.set(String(row._id), row);
      }
    }

    const summary = {
      groupCount: groups.length,
      expenseCount: 0,
      totalGroupSpendingPaise: 0,
      paidByMePaise: 0,
      mySharePaise: 0,
      netBalancePaise: 0,
      pendingPayments: 0,
      settledPaise: 0,
      unsettledPaise: 0,
      settlementProgressPercent: 0,
    };

    const groupSummaries = groups.map((group) => {
      const idStr = String(group._id);
      const exp = expenseByGroup.get(idStr) || {
        expenseCount: 0,
        totalGroupSpendingPaise: 0,
        paidByMePaise: 0,
        mySharePaise: 0,
      };
      const set = settlementByGroup.get(idStr) || {
        pendingPayments: 0,
        sentSettlementsPaise: 0,
        receivedSettlementsPaise: 0,
      };

      const {
        paidByMePaise: groupPaidByMePaise,
        netBalancePaise: groupNetBalancePaise,
        settledAmountPaise: groupSettledPaise,
      } = computeGroupFinancialStats(
        exp.paidByMePaise,
        exp.mySharePaise,
        set.sentSettlementsPaise,
        set.receivedSettlementsPaise
      );

      summary.expenseCount += exp.expenseCount;
      summary.totalGroupSpendingPaise += exp.totalGroupSpendingPaise;
      summary.paidByMePaise += groupPaidByMePaise;
      summary.mySharePaise += exp.mySharePaise;
      summary.netBalancePaise += groupNetBalancePaise;
      summary.pendingPayments += set.pendingPayments;
      summary.settledPaise += groupSettledPaise;
      summary.unsettledPaise += Math.abs(groupNetBalancePaise);

      return {
        _id: group._id,
        name: group.name,
        description: group.description,
        updatedAt: group.updatedAt,
        expenseCount: exp.expenseCount,
        totalGroupSpendingPaise: exp.totalGroupSpendingPaise,
        paidByMePaise: groupPaidByMePaise,
        mySharePaise: exp.mySharePaise,
        netBalancePaise: groupNetBalancePaise,
        pendingPayments: set.pendingPayments,
      };
    });

    const totalSettlementFlowPaise =
      summary.settledPaise + summary.unsettledPaise;
    summary.settlementProgressPercent =
      summary.settledPaise > 0 && totalSettlementFlowPaise > 0
        ? Math.min(
            100,
            Math.round((summary.settledPaise / totalSettlementFlowPaise) * 10000) /
              100
          )
        : 0;

    const payload = {
      summary,
      groups: groupSummaries,
      recentActivity: activityResult.activities,
      activityTotal: activityResult.pagination.total,
    };

    if (cacheKey) {
      await setCache(cacheKey, payload, 60);
    }

    return res.status(200).json({
      success: true,
      data: payload,
      cached: false,
    });
  } catch (error) {
    console.error("[DASHBOARD SUMMARY ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load dashboard",
    });
  }
};

const getActivities = async (req, res) => {
  try {
    const userId = req.user._id;
    const userIdStr = String(userId);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || ACTIVITY_PAGE_LIMIT)
    );

    const cacheVersion = await getUserCacheVersion(userIdStr);
    const cacheKey = cacheVersion
      ? getUserActivityCacheKey(userIdStr, cacheVersion, page, limit)
      : null;

    if (cacheKey) {
      const cached = await getCache(cacheKey);
      if (cached) {
        return res.status(200).json({
          success: true,
          data: cached,
          cached: true,
        });
      }
    }

    const result = await queryUserActivities(userId, { page, limit });

    if (cacheKey) {
      await setCache(cacheKey, result, 60);
    }

    return res.status(200).json({
      success: true,
      data: result,
      cached: false,
    });
  } catch (error) {
    console.error("[GET ACTIVITIES ERROR]", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load activity feed",
    });
  }
};

module.exports = {
  getDashboardSummary,
  getActivities,
};
