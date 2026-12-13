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
      })
        .select("name description updatedAt")
        .sort({ updatedAt: -1 })
        .lean(),
      queryUserActivities(userId, { page: 1, limit: OVERVIEW_ACTIVITY_LIMIT }),
    ]);

    const groupIds = groups.map((group) => group._id);

    let expenseStats = {
      expenseCount: 0,
      totalGroupSpendingPaise: 0,
      paidByMePaise: 0,
      mySharePaise: 0,
    };
    let settlementStats = {
      pendingPayments: 0,
      sentSettlementsPaise: 0,
      receivedSettlementsPaise: 0,
    };

    if (groupIds.length > 0) {
      const [expenseAgg, settlementAgg] = await Promise.all([
        Expense.aggregate([
          { $match: { group: { $in: groupIds } } },
          {
            $project: {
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
              _id: null,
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
              _id: null,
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

      if (expenseAgg[0]) expenseStats = expenseAgg[0];
      if (settlementAgg[0]) settlementStats = settlementAgg[0];
    }

    const netBalancePaise =
      expenseStats.paidByMePaise -
      expenseStats.mySharePaise +
      settlementStats.sentSettlementsPaise -
      settlementStats.receivedSettlementsPaise;

    const groupSummaries = groups.map((group) => ({
      _id: group._id,
      name: group.name,
      description: group.description,
      updatedAt: group.updatedAt,
    }));

    const payload = {
      summary: {
        groupCount: groups.length,
        expenseCount: expenseStats.expenseCount,
        totalGroupSpendingPaise: expenseStats.totalGroupSpendingPaise,
        paidByMePaise: expenseStats.paidByMePaise,
        mySharePaise: expenseStats.mySharePaise,
        netBalancePaise,
        pendingPayments: settlementStats.pendingPayments,
      },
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
