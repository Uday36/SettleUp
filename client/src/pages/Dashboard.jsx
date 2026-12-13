import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Receipt,
  Scale,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  dismissDashboardActivity,
  getDashboardSummary,
} from "../services/dashboardService";
import UserAvatar from "../components/UserAvatar";

const formatMoney = (paise = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);

const formatActivityDate = (value) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const SETTLEMENT_BADGE = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  completed: "bg-[#dcfce7] text-[#166534]",
  cancelled: "bg-[#fee2e2] text-[#991b1b]",
};

function ActivityRow({ activity, currentUserId, onDismiss }) {
  const isSameUser = (u) => Boolean(u?._id && String(u._id) === currentUserId);
  const labelUser = (u, fallback = "Member") => {
    const name = u?.name || fallback;
    return isSameUser(u) ? `${name} (You)` : name;
  };

  const actorName = labelUser(activity.actor, "A member");
  const groupName = activity.group?.name || "Group";
  const targetUrl = activity.group?._id ? `/groups/${activity.group._id}` : "/groups";

  let title = "";
  let detail = "";
  let badge = null;
  let badgeIcon = Receipt;
  let badgeTone = "bg-[#f0f1ec] text-[#343a35]";
  let amount = null;

  if (activity.type === "expense") {
    title = `${actorName} added "${activity.title}"`;
    detail = `${groupName} · Paid by ${labelUser(activity.paidBy, "Unknown")}`;
    badge = (
      <span className="inline-flex items-center rounded-md bg-[#f1f3ee] px-2 py-0.5 text-[11px] font-medium capitalize text-[#455046]">
        {activity.splitType} split
      </span>
    );
    badgeIcon = Receipt;
    badgeTone = "bg-[#edf2eb] text-[#455e4c]";
    amount = formatMoney(activity.amountPaise);
  } else if (activity.type === "settlement") {
    const fromName = labelUser(activity.from);
    const toName = labelUser(activity.to);
    title =
      activity.status === "completed"
        ? `${fromName} settled payment with ${toName}`
        : activity.status === "cancelled"
          ? `${fromName} cancelled payment to ${toName}`
          : `${fromName} recorded payment to ${toName}`;
    detail = groupName;
    badge = (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
          SETTLEMENT_BADGE[activity.status] || "bg-[#f1f3ee] text-[#4b554c]"
        }`}
      >
        {activity.status}
      </span>
    );
    badgeIcon = CheckCircle2;
    badgeTone =
      activity.status === "completed"
        ? "bg-[#dcfce7] text-[#15803d]"
        : activity.status === "cancelled"
          ? "bg-[#fee2e2] text-[#b91c1c]"
          : "bg-[#fef3c7] text-[#92400e]";
    amount = formatMoney(activity.amountPaise);
  } else if (activity.type === "group_created") {
    title = `${actorName} created "${groupName}"`;
    detail = "New group started";
    badgeIcon = Users;
    badgeTone = "bg-[#e9efea] text-[#455e4c]";
  } else if (activity.type === "member_joined") {
    title = `${actorName} joined "${groupName}"`;
    detail = "Group membership updated";
    badgeIcon = UserPlus;
    badgeTone = "bg-[#e9efea] text-[#455e4c]";
  }

  const ActivityIcon = badgeIcon;

  return (
    <div className="flex items-center justify-between gap-2 transition-colors hover:bg-[#f9faf7]">
      <Link
        to={targetUrl}
        className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative shrink-0">
            <UserAvatar user={activity.actor} size="md" />
            <span
              className={`absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full border border-white ${badgeTone}`}
            >
              <ActivityIcon size={11} />
            </span>
          </div>

          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#555c55]">
              <span>{detail}</span>
              {badge}
            </div>
          </div>
        </div>

        <div className="shrink-0 sm:text-right">
          {amount && (
            <p className="font-semibold text-slate-900">{amount}</p>
          )}
          <p className="mt-0.5 text-xs text-[#5e655d]">
            {formatActivityDate(activity.createdAt)}
          </p>
        </div>
      </Link>

      <button
        type="button"
        onClick={() => onDismiss(activity.id)}
        aria-label="Close activity"
        title="Close"
        className="mr-4 grid size-8 shrink-0 place-items-center rounded-lg text-[#6a7169] transition-colors hover:bg-[#fee2e2] hover:text-[#b91c1c]"
      >
        <X size={16} />
      </button>
    </div>
  );
}

function Dashboard() {
  const { user, logout } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [clearingAll, setClearingAll] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getDashboardSummary();
      setData(result);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load dashboard"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Fetch dashboard data on entry.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDashboard();
  }, [loadDashboard]);

  const summary = data?.summary;
  const recentActivity = data?.recentActivity || [];
  const currentUserId = String(user?.id || user?._id || "");

  const handleDismissActivity = async (activityId) => {
    const previous = recentActivity;
    setData((current) =>
      current
        ? {
            ...current,
            recentActivity: (current.recentActivity || []).filter(
              (item) => item.id !== activityId
            ),
          }
        : current
    );

    try {
      await dismissDashboardActivity({ activityId });
    } catch (err) {
      setData((current) =>
        current ? { ...current, recentActivity: previous } : current
      );
      setError(
        err.response?.data?.message || "Unable to dismiss activity item"
      );
    }
  };

  const handleDismissAllActivity = async () => {
    const previous = recentActivity;
    setClearingAll(true);
    setData((current) =>
      current ? { ...current, recentActivity: [] } : current
    );

    try {
      await dismissDashboardActivity({ all: true });
    } catch (err) {
      setData((current) =>
        current ? { ...current, recentActivity: previous } : current
      );
      setError(
        err.response?.data?.message || "Unable to close all activities"
      );
    } finally {
      setClearingAll(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Link to="/dashboard" className="text-2xl font-bold text-slate-900">
            SettleUp
          </Link>

          <div className="flex items-center gap-4">
            <Link
              to="/groups"
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              My Groups
            </Link>

            <button
              onClick={logout}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm text-slate-500">Your overview</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              Welcome, {user?.name}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Keep track of your groups, expenses and payments.
            </p>
          </div>

          <Link
            to="/groups"
            className="inline-flex w-fit items-center rounded-lg bg-slate-900 px-5 py-3 text-sm font-medium text-white hover:bg-slate-700"
          >
            Manage groups
          </Link>
        </div>

        {error && (
          <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <span>{error}</span>
            <button
              onClick={loadDashboard}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Loading your dashboard...
          </div>
        ) : data ? (
          <>
            <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="My groups"
                value={summary.groupCount}
                icon={Users}
                iconTone="bg-[#e9efea] text-[#455e4c]"
              />
              <StatCard
                label="Total group spending"
                value={formatMoney(summary.totalGroupSpendingPaise)}
                icon={Receipt}
                iconTone="bg-[#f0f1ec] text-[#2b312c]"
              />
              <StatCard
                label="Paid by me"
                value={formatMoney(summary.paidByMePaise)}
                icon={Wallet}
                iconTone="bg-[#dcfce7] text-[#15803d]"
                valueTone="text-[#15803d]"
              />
              <StatCard
                label="My expense share"
                value={formatMoney(summary.mySharePaise)}
                icon={Scale}
                iconTone="bg-[#f8eae9] text-[#9c4a47]"
              />
            </section>

            <section className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#4e564f]">
                    My overall balance
                  </p>
                  <span
                    className={`grid size-8 place-items-center rounded-lg ${
                      summary.netBalancePaise > 0
                        ? "bg-[#dcfce7] text-[#15803d]"
                        : summary.netBalancePaise < 0
                          ? "bg-[#fee2e2] text-[#b91c1c]"
                          : "bg-[#f0f1ec] text-[#4e564f]"
                    }`}
                  >
                    <CheckCircle2 size={16} />
                  </span>
                </div>
                <p
                  className={`mt-2 text-2xl font-bold ${
                    summary.netBalancePaise > 0
                      ? "text-emerald-600"
                      : summary.netBalancePaise < 0
                        ? "text-red-600"
                        : "text-slate-900"
                  }`}
                >
                  {summary.netBalancePaise > 0
                    ? `You Receive ${formatMoney(summary.netBalancePaise)}`
                    : summary.netBalancePaise < 0
                      ? `You Pay ${formatMoney(Math.abs(summary.netBalancePaise))}`
                      : "You are settled"}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Based on expenses and completed settlements across your groups.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#4e564f]">
                    Pending payment requests
                  </p>
                  <div className="flex items-center gap-2">
                    {summary.pendingPayments > 0 && (
                      <span className="inline-flex items-center rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-semibold text-[#92400e]">
                        Pending
                      </span>
                    )}
                    <span
                      className={`grid size-8 place-items-center rounded-lg ${
                        summary.pendingPayments > 0
                          ? "bg-[#fef3c7] text-[#92400e]"
                          : "bg-[#f0f1ec] text-[#4e564f]"
                      }`}
                    >
                      <Clock size={16} />
                    </span>
                  </div>
                </div>
                <p
                  className={`mt-2 text-2xl font-bold ${
                    summary.pendingPayments > 0
                      ? "text-[#b45309]"
                      : "text-slate-900"
                  }`}
                >
                  {summary.pendingPayments}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Requests waiting for confirmation.
                </p>
              </div>
            </section>

            {/* Recent Activity */}
            <section className="mt-10">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Recent activity
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Your latest expenses, settlements, and group updates.
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  {recentActivity.length > 0 && (
                    <button
                      type="button"
                      disabled={clearingAll}
                      onClick={handleDismissAllActivity}
                      className="rounded-lg border border-[#d9dcd3] bg-[#fbfbf8] px-3 py-1.5 text-xs font-semibold text-[#2b312c] transition-colors hover:border-[#fecaca] hover:bg-[#fef2f2] hover:text-[#b91c1c] disabled:opacity-50"
                    >
                      {clearingAll ? "Closing..." : "Close all"}
                    </button>
                  )}

                  <Link
                    to="/groups"
                    className="text-sm font-semibold text-[#455e4c] hover:text-[#2b312c]"
                  >
                    Open groups →
                  </Link>
                </div>
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {recentActivity.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="font-medium text-slate-800">
                      No recent activity yet
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Your account&apos;s new expenses, settlements, and group updates will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {recentActivity.map((activity) => (
                      <ActivityRow
                        key={activity.id}
                        activity={activity}
                        currentUserId={currentUserId}
                        onDismiss={handleDismissActivity}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="mt-10">
              <h2 className="text-xl font-semibold text-slate-900">
                Your groups
              </h2>

              {data.groups.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-[#cfd4ca] bg-white p-8 text-center">
                  <p className="font-medium text-slate-800">
                    You haven&apos;t joined any groups yet.
                  </p>
                  <Link
                    to="/groups"
                    className="mt-3 inline-block text-sm font-semibold text-[#455e4c] underline hover:text-[#2b312c]"
                  >
                    Create your first group
                  </Link>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.groups.map((group) => (
                    <Link
                      key={group._id}
                      to={`/groups/${group._id}`}
                      className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-[#b7bfb2] hover:shadow-sm"
                    >
                      <h3 className="font-semibold text-slate-900">
                        {group.name}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-500">
                        {group.description || "No group description"}
                      </p>
                      <p className="mt-4 text-sm font-semibold text-[#455e4c]">
                        View group →
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  iconTone,
  valueTone = "text-slate-900",
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-[#4e564f]">{label}</p>
        {Icon && (
          <span
            className={`grid size-8 shrink-0 place-items-center rounded-lg ${iconTone}`}
          >
            <Icon size={16} />
          </span>
        )}
      </div>
      <p className={`mt-2 text-xl font-bold ${valueTone}`}>{value}</p>
    </div>
  );
}

export default Dashboard;
