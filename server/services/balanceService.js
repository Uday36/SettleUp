const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const Activity = require("../models/Activity");

const getId = (value) => {
  if (!value) return null;
  return String(value._id || value);
};

const getGroupFinancials = async (group) => {
  const groupId = group._id;

  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: groupId })
      .populate("paidBy", "name email avatarUrl")
      .populate("participants.user", "name email avatarUrl")
      .sort({ createdAt: -1 })
      .lean(),

    Settlement.find({
      group: groupId,
      status: { $in: ["pending", "completed"] },
    })
      .populate("from", "name email avatarUrl")
      .populate("to", "name email avatarUrl")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const members = group.members.map((member) => {
    const user = member.user;

    return {
      userId: getId(user),
      name: user?.name || "Unknown member",
      email: user?.email || "",
      avatarUrl: user?.avatarUrl || "",
      paidPaise: 0,
      sharePaise: 0,
      netBalancePaise: 0,
    };
  });

  const memberMap = new Map(
    members.map((member) => [member.userId, member])
  );

  let totalExpensePaise = 0;

  for (const expense of expenses) {
    totalExpensePaise += expense.amountPaise;

    const payerId = getId(expense.paidBy);
    const payer = memberMap.get(payerId);

    if (payer) {
      payer.paidPaise += expense.amountPaise;
    }

    for (const participant of expense.participants) {
      const participantId = getId(participant.user);
      const member = memberMap.get(participantId);

      if (member) {
        member.sharePaise += participant.amountPaise;
      }
    }
  }

  for (const member of members) {
    member.netBalancePaise = member.paidPaise - member.sharePaise;
  }

  let totalSettledPaise = 0;

  // Apply completed settlements oldest-first, capped by each member's remaining
  // expense balance so deleting historical expenses never flips balances negative/positive.
  const completedChronological = settlements
    .filter((settlement) => settlement.status === "completed")
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

  for (const settlement of completedChronological) {
    totalSettledPaise += settlement.amountPaise;

    const fromId = getId(settlement.from);
    const toId = getId(settlement.to);

    const sender = memberMap.get(fromId);
    const receiver = memberMap.get(toId);

    if (
      sender &&
      receiver &&
      sender.netBalancePaise < 0 &&
      receiver.netBalancePaise > 0
    ) {
      const applicablePaise = Math.min(
        settlement.amountPaise,
        Math.abs(sender.netBalancePaise),
        receiver.netBalancePaise
      );
      sender.netBalancePaise += applicablePaise;
      receiver.netBalancePaise -= applicablePaise;
    }
  }

  for (const member of members) {
    member.balanceStatus =
      member.netBalancePaise > 0
        ? "gets_back"
        : member.netBalancePaise < 0
          ? "owes"
          : "settled";
  }

  const pendingOutgoing = new Map();
  const pendingIncoming = new Map();

  for (const settlement of settlements) {
    if (settlement.status !== "pending") continue;

    const fromId = getId(settlement.from);
    const toId = getId(settlement.to);

    if (fromId) {
      pendingOutgoing.set(
        fromId,
        (pendingOutgoing.get(fromId) || 0) + settlement.amountPaise
      );
    }

    if (toId) {
      pendingIncoming.set(
        toId,
        (pendingIncoming.get(toId) || 0) + settlement.amountPaise
      );
    }
  }

  const debtors = members
    .filter((member) => member.netBalancePaise < 0)
    .map((member) => ({
      userId: member.userId,
      name: member.name,
      avatarUrl: member.avatarUrl || "",
      remainingPaise: Math.max(
        0,
        Math.abs(member.netBalancePaise) -
          (pendingOutgoing.get(member.userId) || 0)
      ),
    }))
    .filter((member) => member.remainingPaise > 0)
    .sort((a, b) => b.remainingPaise - a.remainingPaise);

  const creditors = members
    .filter((member) => member.netBalancePaise > 0)
    .map((member) => ({
      userId: member.userId,
      name: member.name,
      avatarUrl: member.avatarUrl || "",
      remainingPaise: Math.max(
        0,
        member.netBalancePaise -
          (pendingIncoming.get(member.userId) || 0)
      ),
    }))
    .filter((member) => member.remainingPaise > 0)
    .sort((a, b) => b.remainingPaise - a.remainingPaise);

  const suggestions = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (
    debtorIndex < debtors.length &&
    creditorIndex < creditors.length
  ) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];

    const amountPaise = Math.min(
      debtor.remainingPaise,
      creditor.remainingPaise
    );

    if (amountPaise > 0) {
      suggestions.push({
        from: {
          userId: debtor.userId,
          name: debtor.name,
          avatarUrl: debtor.avatarUrl || "",
        },
        to: {
          userId: creditor.userId,
          name: creditor.name,
          avatarUrl: creditor.avatarUrl || "",
        },
        amountPaise,
      });
    }

    debtor.remainingPaise -= amountPaise;
    creditor.remainingPaise -= amountPaise;

    if (debtor.remainingPaise === 0) debtorIndex += 1;
    if (creditor.remainingPaise === 0) creditorIndex += 1;
  }

  return {
    summary: {
      totalExpensePaise,
      totalSettledPaise,
      memberCount: members.length,
      expenseCount: expenses.length,
      pendingSettlementCount: settlements.filter(
        (item) => item.status === "pending"
      ).length,
    },
    members,
    suggestions,
    expenses,
    settlements,
  };
};

// Cancel pending settlements that no longer match current group balances after expense edits or deletions
const reconcilePendingSettlements = async (group) => {
  const pendingSettlements = await Settlement.find({
    group: group._id,
    status: "pending",
  }).sort({ createdAt: 1 });

  if (pendingSettlements.length === 0) return;

  const financials = await getGroupFinancials(group);
  const remainingPayable = new Map();
  const remainingReceivable = new Map();

  for (const member of financials.members) {
    remainingPayable.set(
      member.userId,
      member.netBalancePaise < 0 ? Math.abs(member.netBalancePaise) : 0
    );
    remainingReceivable.set(
      member.userId,
      member.netBalancePaise > 0 ? member.netBalancePaise : 0
    );
  }

  const staleIds = [];

  for (const settlement of pendingSettlements) {
    const fromId = getId(settlement.from);
    const toId = getId(settlement.to);
    const payable = remainingPayable.get(fromId) || 0;
    const receivable = remainingReceivable.get(toId) || 0;

    if (
      fromId &&
      toId &&
      settlement.amountPaise > 0 &&
      settlement.amountPaise <= payable &&
      settlement.amountPaise <= receivable
    ) {
      remainingPayable.set(fromId, payable - settlement.amountPaise);
      remainingReceivable.set(toId, receivable - settlement.amountPaise);
    } else {
      staleIds.push(settlement._id);
    }
  }

  if (staleIds.length > 0) {
    await Settlement.updateMany(
      { _id: { $in: staleIds }, status: "pending" },
      { $set: { status: "cancelled" } }
    );
    await Activity.updateMany(
      { sourceKey: { $in: staleIds.map((id) => `settlement-${id}`) } },
      { $set: { status: "cancelled" } }
    );
  }
};

module.exports = { getGroupFinancials, reconcilePendingSettlements };