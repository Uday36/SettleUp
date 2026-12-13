import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, Clock, Receipt, Users, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import UserAvatar from "./UserAvatar";

import {
  getGroupBalances,
  getGroupSettlements,
  createSettlement,
  confirmSettlement,
  cancelSettlement,
} from "../services/balanceService";

const formatMoney = (paise = 0) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
};

const getUserId = (value) => {
  if (!value) return "";
  return String(value._id || value);
};

const formatDate = (value) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const INITIAL_SETTLEMENT_COUNT = 3;
const SETTLEMENT_LOAD_STEP = 10;

const STATUS_BADGE_STYLES = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  completed: "bg-[#dcfce7] text-[#166534]",
  cancelled: "bg-[#fee2e2] text-[#991b1b]",
};

function GroupBalanceSummary({ group, refreshTrigger = 0 }) {
  const { user } = useAuth();

  const [financials, setFinancials] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [settlementStatusFilter, setSettlementStatusFilter] = useState("");
  const [visibleSettlementCount, setVisibleSettlementCount] = useState(
    INITIAL_SETTLEMENT_COUNT
  );
  const [settlementPagination, setSettlementPagination] = useState({
    total: 0,
    hasMore: false,
  });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [activeModal, setActiveModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const currentUserId = getUserId(user?.id || user?._id);
  const groupId = group?._id;

  const loadSettlementHistory = useCallback(async () => {
    if (!groupId) return;

    try {
      setHistoryLoading(true);
      setHistoryError("");
      const params = { page: 1, limit: visibleSettlementCount };
      if (settlementStatusFilter) params.status = settlementStatusFilter;

      const settlementResponse = await getGroupSettlements(groupId, params);
      setSettlements(settlementResponse.data || []);
      if (settlementResponse.pagination) {
        setSettlementPagination({
          total: settlementResponse.pagination.total || 0,
          hasMore: Boolean(settlementResponse.pagination.hasMore),
        });
      }
    } catch (err) {
      setHistoryError(
        err.response?.data?.message || "Unable to load settlement history"
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [groupId, settlementStatusFilter, visibleSettlementCount]);

  const loadFinancials = useCallback(async () => {
    if (!groupId) return;

    try {
      setError("");

      const balanceResponse = await getGroupBalances(groupId);
      setFinancials(balanceResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load group balances"
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    // Load the latest balances when the selected group or group data changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadFinancials();
  }, [loadFinancials, refreshTrigger]);

  useEffect(() => {
    // Load filtered and paginated settlement history from the backend.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSettlementHistory();
  }, [loadSettlementHistory, refreshTrigger]);

  useEffect(() => {
    if (!activeModal) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setActiveModal(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal]);

  const myBalance = useMemo(() => {
    return financials?.members?.find(
      (member) => member.userId === currentUserId
    );
  }, [financials, currentUserId]);

  const handleCreateSettlement = async (suggestion) => {
    try {
      setActionLoading(suggestion.to.userId);
      setError("");
      setSuccess("");

      await createSettlement(group._id, {
        to: suggestion.to.userId,
        amountPaise: suggestion.amountPaise,
      });

      setSuccess("Payment request created successfully.");
      await Promise.all([loadFinancials(), loadSettlementHistory()]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to create payment request"
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleConfirm = async (settlementId) => {
    try {
      setActionLoading(settlementId);
      setError("");
      setSuccess("");

      await confirmSettlement(settlementId);

      setSuccess("Payment confirmed successfully.");
      await Promise.all([loadFinancials(), loadSettlementHistory()]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to confirm payment"
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleCancel = async (settlementId) => {
    try {
      setActionLoading(settlementId);
      setError("");
      setSuccess("");

      await cancelSettlement(settlementId);

      setSuccess("Payment request cancelled.");
      await Promise.all([loadFinancials(), loadSettlementHistory()]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to cancel payment request"
      );
    } finally {
      setActionLoading("");
    }
  };

  if (loading) {
    return (
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-slate-500">
          Loading group balances...
        </p>
      </section>
    );
  }

  if (!financials) {
    return (
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-red-600">
          {error || "Unable to load group balances."}
        </p>

        <button
          onClick={loadFinancials}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Try again
        </button>
      </section>
    );
  }

  const summary = financials.summary;
  const expensesList = financials.expenses || [];
  const expensesTotalPaise = expensesList.reduce(
    (sum, item) => sum + (item.amountPaise || 0),
    0
  );
  const allGroupSettlements = financials.settlements || [];
  const completedSettlements = allGroupSettlements
    .filter((item) => item.status === "completed")
    .sort(
      (a, b) =>
        new Date(b.confirmedAt || b.updatedAt || b.createdAt).getTime() -
        new Date(a.confirmedAt || a.updatedAt || a.createdAt).getTime()
    );
  const settledTotalPaise = completedSettlements.reduce(
    (sum, item) => sum + (item.amountPaise || 0),
    0
  );
  const pendingSettlements = allGroupSettlements.filter(
    (item) => item.status === "pending"
  );
  const outstandingSuggestions = financials.suggestions || [];
  const outstandingTotalPaise =
    pendingSettlements.reduce((sum, item) => sum + (item.amountPaise || 0), 0) +
    outstandingSuggestions.reduce(
      (sum, item) => sum + (item.amountPaise || 0),
      0
    );

  const totalSettlementRecords = settlementPagination.total || settlements.length;
  const hasMoreSettlements = settlementPagination.hasMore;
  const canCollapseSettlements =
    totalSettlementRecords > INITIAL_SETTLEMENT_COUNT &&
    visibleSettlementCount > INITIAL_SETTLEMENT_COUNT;

  return (
    <section className="mt-6 space-y-5 sm:mt-8 sm:space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">
          Balances & Settlements
        </h2>

        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
          Track who pays or receives money and record payments between group members.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveModal("expenses")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#b7bfb2] hover:bg-[#fcfcf9] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#4e564f] sm:text-sm">Total expenses</p>
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#f0f1ec] text-[#2b312c] sm:size-8">
              <Receipt size={15} className="sm:size-4" />
            </span>
          </div>
          <p className="mt-2 truncate text-base font-bold tabular-nums text-[#232824] sm:text-xl">
            {formatMoney(summary.totalExpensePaise)}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#5c655d] transition group-hover:text-[#3f5847] sm:mt-2 sm:text-xs">
            View breakdown
            <ChevronRight
              size={13}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal("settled")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#b7bfb2] hover:bg-[#fcfcf9] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#4e564f] sm:text-sm">Total settled</p>
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#dcfce7] text-[#15803d] sm:size-8">
              <CheckCircle2 size={15} className="sm:size-4" />
            </span>
          </div>
          <p className="mt-2 truncate text-base font-bold tabular-nums text-[#15803d] sm:text-xl">
            {formatMoney(summary.totalSettledPaise)}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#5c655d] transition group-hover:text-[#3f5847] sm:mt-2 sm:text-xs">
            View settled history
            <ChevronRight
              size={13}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal("members")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#b7bfb2] hover:bg-[#fcfcf9] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#4e564f] sm:text-sm">Group members</p>
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#e9efea] text-[#455e4c] sm:size-8">
              <Users size={15} className="sm:size-4" />
            </span>
          </div>
          <p className="mt-2 text-base font-bold tabular-nums text-[#232824] sm:text-xl">
            {summary.memberCount}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#5c655d] transition group-hover:text-[#3f5847] sm:mt-2 sm:text-xs">
            View balances
            <ChevronRight
              size={13}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal("pending")}
          className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#b7bfb2] hover:bg-[#fcfcf9] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#4e564f] sm:text-sm">Pending payments</p>
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-lg sm:size-8 ${
                summary.pendingSettlementCount > 0
                  ? "bg-[#fef3c7] text-[#92400e]"
                  : "bg-[#f0f1ec] text-[#4e564f]"
              }`}
            >
              <Clock size={15} className="sm:size-4" />
            </span>
          </div>
          <p
            className={`mt-2 text-base font-bold tabular-nums sm:text-xl ${
              summary.pendingSettlementCount > 0
                ? "text-[#b45309]"
                : "text-[#232824]"
            }`}
          >
            {summary.pendingSettlementCount}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#5c655d] transition group-hover:text-[#3f5847] sm:mt-2 sm:text-xs">
            View payment details
            <ChevronRight
              size={13}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900 sm:text-lg">
          Your balance
        </h3>

        {myBalance ? (
          <div className="mt-2.5 sm:mt-3">
            <p
              className={`text-xl font-bold tabular-nums sm:text-2xl sm:font-semibold ${
                myBalance.netBalancePaise > 0
                  ? "text-emerald-600"
                  : myBalance.netBalancePaise < 0
                    ? "text-red-600"
                    : "text-slate-700"
              }`}
            >
              {myBalance.netBalancePaise > 0
                ? `You Receive ${formatMoney(myBalance.netBalancePaise)}`
                : myBalance.netBalancePaise < 0
                  ? `You Pay ${formatMoney(
                      Math.abs(myBalance.netBalancePaise)
                    )}`
                  : "You are settled"}
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-[#f5f4ef] p-3 sm:hidden">
              <div>
                <p className="text-[11px] font-medium text-[#5e655d]">You paid</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#232824]">
                  {formatMoney(myBalance.paidPaise)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#5e655d]">Your share</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#232824]">
                  {formatMoney(myBalance.sharePaise)}
                </p>
              </div>
            </div>

            <p className="mt-2 hidden text-sm text-slate-500 sm:block">
              You paid {formatMoney(myBalance.paidPaise)} and your
              expense share is {formatMoney(myBalance.sharePaise)}.
            </p>
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-slate-500 sm:mt-3 sm:text-sm">
            Your balance is not available.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900 sm:text-lg">
          Member balances
        </h3>

        <div className="mt-3 divide-y divide-slate-100 sm:mt-4">
          {financials.members.map((member) => (
            <div
              key={member.userId}
              className="flex items-center justify-between gap-2.5 py-3 sm:gap-2 sm:py-4"
            >
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <UserAvatar user={member} size="md" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-900 sm:text-base">
                    <span className="truncate">{member.name}</span>
                    {member.userId === currentUserId && (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241] sm:ml-0.5 sm:text-[11px]">
                        You
                      </span>
                    )}
                  </p>

                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500 sm:mt-1 sm:truncate sm:text-xs">
                    Paid {formatMoney(member.paidPaise)} · Share{" "}
                    {formatMoney(member.sharePaise)}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums sm:px-3 sm:text-xs ${
                  member.netBalancePaise > 0
                    ? "bg-[#dcfce7] text-[#15803d]"
                    : member.netBalancePaise < 0
                      ? "bg-[#fee2e2] text-[#b91c1c]"
                      : "bg-[#f1f3ee] text-[#4b554c]"
                }`}
              >
                {member.netBalancePaise > 0
                  ? `${
                      member.userId === currentUserId
                        ? "You Receive"
                        : "Receives"
                    } ${formatMoney(member.netBalancePaise)}`
                  : member.netBalancePaise < 0
                    ? `${
                        member.userId === currentUserId ? "You Pay" : "Pays"
                      } ${formatMoney(Math.abs(member.netBalancePaise))}`
                    : "Settled"}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900 sm:text-lg">
          Suggested payments
        </h3>

        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
          These payments can settle the group's outstanding balances.
        </p>

        {financials.suggestions.length === 0 ? (
          <p className="mt-4 rounded-xl border border-[#cde3d2] bg-[#ecfdf3] p-3.5 text-xs font-medium text-[#166534] sm:mt-5 sm:p-4 sm:text-sm">
            {summary.pendingSettlementCount > 0
              ? "Pending payment requests already cover the remaining balances."
              : "Everyone is settled. There are no payments to make."}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 sm:mt-4">
            {financials.suggestions.map((suggestion, index) => {
              const canPay =
                suggestion.from.userId === currentUserId;

              return (
                <div
                  key={`${suggestion.from.userId}-${suggestion.to.userId}-${index}`}
                  className="flex flex-col justify-between gap-2.5 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:py-4"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900 sm:gap-2 sm:text-base">
                      <UserAvatar user={suggestion.from} size="xs" />
                      <span>{suggestion.from.name}</span>
                      {suggestion.from.userId === currentUserId && (
                        <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                          You
                        </span>
                      )}
                      <span className="inline-flex items-center rounded-md bg-[#eef2ec] px-2 py-0.5 text-xs font-semibold text-[#3f5847]">
                        pays
                      </span>
                      <UserAvatar user={suggestion.to} size="xs" />
                      <span>{suggestion.to.name}</span>
                      {suggestion.to.userId === currentUserId && (
                        <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                          You
                        </span>
                      )}
                    </p>

                    <p className="mt-1 text-sm font-bold tabular-nums text-slate-700 sm:font-semibold">
                      {formatMoney(suggestion.amountPaise)}
                    </p>
                  </div>

                  {canPay && (
                    <button
                      onClick={() => handleCreateSettlement(suggestion)}
                      disabled={Boolean(actionLoading)}
                      className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:rounded-lg sm:py-2"
                    >
                      {actionLoading === suggestion.to.userId
                        ? "Please wait..."
                        : "Record payment"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h3 className="text-base font-semibold text-slate-900 sm:text-lg">
              Settlement history
            </h3>

            {totalSettlementRecords > 0 && (
              <span className="text-xs font-medium text-slate-500">
                Showing {settlements.length} of {totalSettlementRecords}
              </span>
            )}
          </div>

          <select
            value={settlementStatusFilter}
            onChange={(e) => {
              setSettlementStatusFilter(e.target.value);
              setVisibleSettlementCount(INITIAL_SETTLEMENT_COUNT);
            }}
            aria-label="Filter settlement history by status"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#2b312c] outline-none focus:border-slate-500 sm:w-auto sm:rounded-lg sm:py-1.5"
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {historyError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {historyError}
          </div>
        )}

        {historyLoading ? (
          <p className="mt-4 text-sm text-slate-500">
            Loading settlement history...
          </p>
        ) : settlements.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            {settlementStatusFilter
              ? `No ${settlementStatusFilter} settlements found.`
              : "No payments have been recorded yet."}
          </p>
        ) : (
          <>
            <div className="mt-4 divide-y divide-slate-100">
              {settlements.map((settlement) => {
                const senderId = getUserId(settlement.from);
                const receiverId = getUserId(settlement.to);

                const isReceiver = receiverId === currentUserId;
                const isSender = senderId === currentUserId;

                return (
                  <div
                    key={settlement._id}
                    className="flex flex-col justify-between gap-2.5 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:py-4"
                  >
                    <div>
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900 sm:text-base">
                        <UserAvatar user={settlement.from} size="xs" />
                        <span>{settlement.from?.name}</span>
                        {isSender && (
                          <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                            You
                          </span>
                        )}
                        <span className="inline-flex items-center rounded-md bg-[#eef0ea] px-2 py-0.5 text-xs font-semibold text-[#343a35]">
                          paid
                        </span>
                        <UserAvatar user={settlement.to} size="xs" />
                        <span>{settlement.to?.name}</span>
                        {isReceiver && (
                          <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                            You
                          </span>
                        )}
                      </p>

                      <div className="mt-1.5 flex items-center justify-between gap-2 sm:mt-1 sm:block">
                        <p className="text-sm font-bold tabular-nums text-slate-700 sm:font-semibold">
                          {formatMoney(settlement.amountPaise)}
                        </p>

                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize sm:mt-1.5 ${
                            STATUS_BADGE_STYLES[settlement.status] ||
                            "bg-[#f1f3ee] text-[#4b554c]"
                          }`}
                        >
                          {settlement.status}
                        </span>
                      </div>
                    </div>

                    {settlement.status === "pending" && (
                      <div className="flex flex-wrap gap-2">
                        {isReceiver && (
                          <button
                            onClick={() =>
                              handleConfirm(settlement._id)
                            }
                            disabled={Boolean(actionLoading)}
                            className="flex-1 rounded-xl bg-[#15803d] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#166534] disabled:opacity-50 sm:flex-initial sm:rounded-lg sm:py-2"
                          >
                            {actionLoading === settlement._id
                              ? "Please wait..."
                              : "Confirm received"}
                          </button>
                        )}

                        {isSender && (
                          <button
                            onClick={() =>
                              handleCancel(settlement._id)
                            }
                            disabled={Boolean(actionLoading)}
                            className="flex-1 rounded-xl border border-[#fecaca] bg-[#fffafa] px-4 py-2.5 text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50 sm:flex-initial sm:rounded-lg sm:py-2"
                          >
                            Cancel request
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {(hasMoreSettlements || canCollapseSettlements) && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                {hasMoreSettlements && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleSettlementCount(
                        (prev) => prev + SETTLEMENT_LOAD_STEP
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-4 py-2 text-sm font-medium text-[#3f5847] transition hover:bg-[#f1f3ee] hover:text-[#2b312c]"
                  >
                    View More
                  </button>
                )}

                {canCollapseSettlements && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleSettlementCount(INITIAL_SETTLEMENT_COUNT)
                    }
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                  >
                    View Less
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => Promise.all([loadFinancials(), loadSettlementHistory()])}
          className="w-full rounded-xl border border-slate-200 bg-[#fbfbf8] px-4 py-2.5 text-sm font-medium text-[#2b312c] hover:bg-[#f1f3ee] sm:w-auto sm:rounded-lg sm:py-2"
        >
          Refresh balances
        </button>
      </div>

      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="summary-detail-modal-title"
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6 sm:py-5">
              <div>
                <h3
                  id="summary-detail-modal-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  {activeModal === "expenses" && "Total expenses breakdown"}
                  {activeModal === "settled" && "Settled payments history"}
                  {activeModal === "members" && "Group members & balances"}
                  {activeModal === "pending" && "Pending & outstanding payments"}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {activeModal === "expenses" &&
                    `${expensesList.length} ${
                      expensesList.length === 1 ? "expense" : "expenses"
                    } · Total ${formatMoney(expensesTotalPaise)}`}
                  {activeModal === "settled" &&
                    `${completedSettlements.length} confirmed ${
                      completedSettlements.length === 1 ? "payment" : "payments"
                    } · Total ${formatMoney(settledTotalPaise)}`}
                  {activeModal === "members" &&
                    `${financials.members.length} ${
                      financials.members.length === 1 ? "member" : "members"
                    } in ${group?.name || "this group"}`}
                  {activeModal === "pending" &&
                    `${pendingSettlements.length} awaiting confirmation · ${outstandingSuggestions.length} suggested`}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close details"
                onClick={() => setActiveModal(null)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4">
              {activeModal === "expenses" && (
                expensesList.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No expenses recorded in this group yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {expensesList.map((expense) => (
                      <div
                        key={expense._id}
                        className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {expense.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <UserAvatar user={expense.paidBy} size="xs" />
                            <span>
                              Paid by {expense.paidBy?.name || "Unknown"}
                            </span>
                            {getUserId(expense.paidBy) === currentUserId && (
                              <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                                You
                              </span>
                            )}
                            <span>·</span>
                            <span>{formatDate(expense.createdAt)}</span>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <p className="font-semibold text-slate-900">
                            {formatMoney(expense.amountPaise)}
                          </p>
                          <span className="inline-flex items-center rounded-md bg-[#f1f3ee] px-2 py-0.5 text-[11px] font-medium capitalize text-[#455046]">
                            {expense.splitType} split
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {activeModal === "settled" && (
                completedSettlements.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No confirmed settlements recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {completedSettlements.map((settlement) => {
                      const isSender = getUserId(settlement.from) === currentUserId;
                      const isReceiver = getUserId(settlement.to) === currentUserId;

                      return (
                        <div
                          key={settlement._id}
                          className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                              <UserAvatar user={settlement.from} size="xs" />
                              <span>{settlement.from?.name || "Member"}</span>
                              {isSender && (
                                <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                                  You
                                </span>
                              )}
                              <span className="inline-flex items-center rounded-md bg-[#eef0ea] px-2 py-0.5 text-xs font-semibold text-[#343a35]">
                                paid
                              </span>
                              <UserAvatar user={settlement.to} size="xs" />
                              <span>{settlement.to?.name || "Member"}</span>
                              {isReceiver && (
                                <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Confirmed on{" "}
                              {formatDate(
                                settlement.confirmedAt ||
                                  settlement.updatedAt ||
                                  settlement.createdAt
                              )}
                            </p>
                          </div>

                          <p className="font-semibold text-[#15803d]">
                            {formatMoney(settlement.amountPaise)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {activeModal === "members" && (
                <div className="divide-y divide-slate-100">
                  {financials.members.map((member) => (
                    <div
                      key={member.userId}
                      className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar user={member} size="md" />
                        <div>
                          <p className="font-medium text-slate-900">
                            {member.name}
                            {member.userId === currentUserId && (
                              <span className="ml-2 inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[11px] font-semibold text-[#3a5241]">
                                You
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Paid {formatMoney(member.paidPaise)} · Share{" "}
                            {formatMoney(member.sharePaise)}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ${
                          member.netBalancePaise > 0
                            ? "bg-[#dcfce7] text-[#15803d]"
                            : member.netBalancePaise < 0
                              ? "bg-[#fee2e2] text-[#b91c1c]"
                              : "bg-[#f1f3ee] text-[#4b554c]"
                        }`}
                      >
                        {member.netBalancePaise > 0
                          ? `${
                              member.userId === currentUserId
                                ? "You Receive"
                                : "Receives"
                            } ${formatMoney(member.netBalancePaise)}`
                          : member.netBalancePaise < 0
                            ? `${
                                member.userId === currentUserId
                                  ? "You Pay"
                                  : "Pays"
                              } ${formatMoney(Math.abs(member.netBalancePaise))}`
                            : "Settled"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeModal === "pending" && (
                pendingSettlements.length === 0 &&
                outstandingSuggestions.length === 0 ? (
                  <p className="rounded-xl border border-[#cde3d2] bg-[#ecfdf3] p-4 text-center text-sm font-medium text-[#166534]">
                    All balances are settled. No pending payments.
                  </p>
                ) : (
                  <div className="space-y-6">
                    {pendingSettlements.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Awaiting confirmation ({pendingSettlements.length})
                        </h4>
                        <div className="mt-2 divide-y divide-slate-100">
                          {pendingSettlements.map((settlement) => {
                            const isSender =
                              getUserId(settlement.from) === currentUserId;
                            const isReceiver =
                              getUserId(settlement.to) === currentUserId;

                            return (
                              <div
                                key={settlement._id}
                                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                              >
                                <div>
                                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900">
                                    <UserAvatar user={settlement.from} size="xs" />
                                    <span>{settlement.from?.name || "Member"}</span>
                                    {isSender && (
                                      <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                                        You
                                      </span>
                                    )}
                                    <span className="inline-flex items-center rounded-md bg-[#fef3c7] px-2 py-0.5 text-xs font-semibold text-[#92400e]">
                                      pays
                                    </span>
                                    <UserAvatar user={settlement.to} size="xs" />
                                    <span>{settlement.to?.name || "Member"}</span>
                                    {isReceiver && (
                                      <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                                        You
                                      </span>
                                    )}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-500">
                                    Requested on {formatDate(settlement.createdAt)} ·{" "}
                                    <span className="font-semibold text-[#b45309]">
                                      {formatMoney(settlement.amountPaise)}
                                    </span>
                                  </p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                  {isReceiver && (
                                    <button
                                      type="button"
                                      onClick={() => handleConfirm(settlement._id)}
                                      disabled={Boolean(actionLoading)}
                                      className="rounded-lg bg-[#15803d] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#166534] disabled:opacity-50"
                                    >
                                      {actionLoading === settlement._id
                                        ? "Please wait..."
                                        : "Confirm received"}
                                    </button>
                                  )}
                                  {isSender && (
                                    <button
                                      type="button"
                                      onClick={() => handleCancel(settlement._id)}
                                      disabled={Boolean(actionLoading)}
                                      className="rounded-lg border border-[#fecaca] bg-[#fffafa] px-3 py-1.5 text-xs font-medium text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50"
                                    >
                                      Cancel request
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {outstandingSuggestions.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Outstanding balances to pay (
                          {outstandingSuggestions.length})
                        </h4>
                        <div className="mt-2 divide-y divide-slate-100">
                          {outstandingSuggestions.map((suggestion, index) => {
                            const canPay =
                              suggestion.from.userId === currentUserId;

                            return (
                              <div
                                key={`${suggestion.from.userId}-${suggestion.to.userId}-${index}`}
                                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                              >
                                <div>
                                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900">
                                    <UserAvatar user={suggestion.from} size="xs" />
                                    <span>{suggestion.from.name}</span>
                                    {suggestion.from.userId === currentUserId && (
                                      <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                                        You
                                      </span>
                                    )}
                                    <span className="inline-flex items-center rounded-md bg-[#eef2ec] px-2 py-0.5 text-xs font-semibold text-[#3f5847]">
                                      pays
                                    </span>
                                    <UserAvatar user={suggestion.to} size="xs" />
                                    <span>{suggestion.to.name}</span>
                                    {suggestion.to.userId === currentUserId && (
                                      <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                                        You
                                      </span>
                                    )}
                                  </p>
                                  <p className="mt-1 text-xs font-semibold text-slate-700">
                                    {formatMoney(suggestion.amountPaise)}
                                  </p>
                                </div>

                                {canPay && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCreateSettlement(suggestion)
                                    }
                                    disabled={Boolean(actionLoading)}
                                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-700 disabled:opacity-50"
                                  >
                                    {actionLoading === suggestion.to.userId
                                      ? "Please wait..."
                                      : "Record payment"}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-[#fbfbf8] px-6 py-4">
              <p className="text-sm font-semibold text-slate-800">
                {activeModal === "expenses" &&
                  `Total: ${formatMoney(expensesTotalPaise)}`}
                {activeModal === "settled" &&
                  `Total Settled: ${formatMoney(settledTotalPaise)}`}
                {activeModal === "members" &&
                  `Total Members: ${financials.members.length}`}
                {activeModal === "pending" &&
                  `Total Outstanding: ${formatMoney(outstandingTotalPaise)}`}
              </p>

              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#2b312c] transition hover:bg-[#f1f3ee]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default GroupBalanceSummary;