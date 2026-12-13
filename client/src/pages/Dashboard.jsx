import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  Receipt,
  Scale,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getDashboardSummary } from "../services/dashboardService";
import ActivityRow from "../components/ActivityRow";

const formatMoney = (paise = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);

function Dashboard() {
  const { user, logout } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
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
  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
  const settlementProgress = Math.min(
    100,
    Math.max(0, summary?.settlementProgressPercent ?? 0)
  );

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
        <div className="flex items-center justify-between gap-3 sm:items-end">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-[#626b63] sm:text-sm sm:normal-case sm:tracking-normal sm:text-slate-500">
              Your overview
            </p>
            <h1 className="mt-0.5 truncate text-2xl font-bold text-slate-900 sm:mt-1 sm:text-3xl">
              <span className="sm:hidden">Hi, {firstName}</span>
              <span className="hidden sm:inline">Welcome, {user?.name}</span>
            </h1>
          </div>

          <Link
            to="/groups"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#343a35] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#465c4e] active:scale-[0.98] sm:rounded-lg sm:bg-slate-900 sm:px-5 sm:py-3 sm:text-sm sm:font-medium sm:hover:bg-slate-700"
          >
            <Plus size={15} className="sm:hidden" />
            <span className="sm:hidden">Groups</span>
            <span className="hidden sm:inline">Manage groups</span>
          </Link>
        </div>

        {error && (
          <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:mt-6">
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
          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 text-sm text-slate-500 sm:mt-8 sm:rounded-xl sm:p-8">
            Loading your dashboard...
          </div>
        ) : data ? (
          <>
            {/* Mobile Fintech Summary Layout (< 640px) */}
            <div className="mt-5 space-y-3.5 sm:hidden">
              <div className="rounded-2xl bg-[#2f3a32] p-5 text-[#fbfbf8] shadow-[0_10px_24px_rgba(36,46,39,0.16)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#b9c6bb]">
                    My overall balance
                  </span>
                  {summary.pendingPayments > 0 ? (
                    <Link
                      to="/groups"
                      className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#fde68a]"
                    >
                      <Clock size={11} />
                      <span>{summary.pendingPayments} pending</span>
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#415045] px-2.5 py-0.5 text-[11px] font-medium text-[#e4ede6]">
                      <CheckCircle2 size={11} />
                      <span>Synced</span>
                    </span>
                  )}
                </div>

                <p
                  className={`mt-2 text-[26px] font-bold leading-tight tracking-tight tabular-nums ${
                    summary.netBalancePaise > 0
                      ? "text-[#a7f3d0]"
                      : summary.netBalancePaise < 0
                        ? "text-[#fecaca]"
                        : "text-white"
                  }`}
                >
                  {summary.netBalancePaise > 0
                    ? `You Receive ${formatMoney(summary.netBalancePaise)}`
                    : summary.netBalancePaise < 0
                      ? `You Pay ${formatMoney(Math.abs(summary.netBalancePaise))}`
                      : "You are settled"}
                </p>

                <div
                  role="progressbar"
                  aria-label="Settlement progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(settlementProgress)}
                  className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#415045]"
                >
                  <div
                    className="h-full rounded-full bg-[#4ade80] transition-all duration-500"
                    style={{ width: `${settlementProgress}%` }}
                  />
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-3 border-t border-white/10 pt-3.5">
                  <div>
                    <p className="text-[11px] text-[#b9c6bb]">Paid by me</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-white">
                      {formatMoney(summary.paidByMePaise)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-[#b9c6bb]">My expense share</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-white">
                      {formatMoney(summary.mySharePaise)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/groups"
                  className="rounded-2xl border border-slate-200/75 bg-white p-3.5 shadow-[0_1px_3px_rgba(30,36,31,0.04)] active:scale-[0.98] transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#555e56]">
                      My groups
                    </span>
                    <span className="grid size-7 place-items-center rounded-lg bg-[#e9efea] text-[#455e4c]">
                      <Users size={14} />
                    </span>
                  </div>
                  <p className="mt-2 text-lg font-bold tabular-nums text-slate-900">
                    {summary.groupCount}
                  </p>
                </Link>

                <div className="rounded-2xl border border-slate-200/75 bg-white p-3.5 shadow-[0_1px_3px_rgba(30,36,31,0.04)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#555e56]">
                      Group spend
                    </span>
                    <span className="grid size-7 place-items-center rounded-lg bg-[#f0f1ec] text-[#2b312c]">
                      <Receipt size={14} />
                    </span>
                  </div>
                  <p className="mt-2 truncate text-lg font-bold tabular-nums text-slate-900">
                    {formatMoney(summary.totalGroupSpendingPaise)}
                  </p>
                </div>
              </div>
            </div>

            {/* Desktop Stat Cards (>= 640px, preserved unchanged) */}
            <section className="mt-8 hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-4">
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

            <section className="mt-4 hidden gap-4 sm:grid sm:grid-cols-2">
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
            <section className="mt-7 sm:mt-10">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">
                  Recent activity
                </h2>

                <div className="flex items-center gap-4">
                  <Link
                    to="/activity"
                    className="inline-flex items-center gap-1 rounded-full bg-[#edf2eb] px-3 py-1 text-xs font-semibold text-[#3a5241] transition hover:bg-[#e1ebe0] sm:bg-transparent sm:p-0 sm:text-sm sm:text-[#455e4c] sm:hover:bg-transparent sm:hover:text-[#2b312c]"
                  >
                    <span>View all</span>
                    <ArrowRight size={13} />
                  </Link>

                  <Link
                    to="/groups"
                    className="hidden text-sm font-semibold text-[#455e4c] hover:text-[#2b312c] sm:inline"
                  >
                    Open groups →
                  </Link>
                </div>
              </div>

              <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(30,36,31,0.04)] sm:mt-4 sm:rounded-xl sm:shadow-none">
                {recentActivity.length === 0 ? (
                  <div className="p-7 text-center sm:p-8">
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
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="mt-7 sm:mt-10">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">
                  Your groups
                </h2>
                {data.groups.length > 0 && (
                  <Link
                    to="/groups"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#455e4c] sm:hidden"
                  >
                    See all
                    <ArrowRight size={13} />
                  </Link>
                )}
              </div>

              {data.groups.length === 0 ? (
                <div className="mt-3 rounded-2xl border border-dashed border-[#cfd4ca] bg-white p-7 text-center sm:mt-4 sm:rounded-xl sm:p-8">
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
                <div className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 sm:mt-4 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
                  {data.groups.map((group) => {
                    const groupNet = group.netBalancePaise || 0;
                    return (
                      <Link
                        key={group._id}
                        to={`/groups/${group._id}`}
                        className="min-w-[248px] snap-start rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(30,36,31,0.04)] transition active:scale-[0.98] hover:border-[#b7bfb2] hover:shadow-sm sm:min-w-0 sm:rounded-xl sm:p-5 sm:shadow-none"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate font-semibold text-slate-900">
                            {group.name}
                          </h3>
                          <span
                            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums sm:text-[11px] ${
                              groupNet > 0
                                ? "bg-[#dcfce7] text-[#15803d]"
                                : groupNet < 0
                                  ? "bg-[#fee2e2] text-[#b91c1c]"
                                  : "bg-[#f1f3ee] text-[#4b554c]"
                            }`}
                          >
                            {groupNet > 0
                              ? `+${formatMoney(groupNet)}`
                              : groupNet < 0
                                ? `-${formatMoney(Math.abs(groupNet))}`
                                : "Settled"}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-1 text-xs text-slate-500 sm:mt-2 sm:line-clamp-2 sm:text-sm">
                          {group.description || "No group description"}
                        </p>

                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#f5f4ef] px-3 py-2 sm:rounded-lg">
                          <div>
                            <p className="text-[10px] font-medium text-[#5e655d] sm:text-[11px]">
                              Paid by me
                            </p>
                            <p className="mt-0.5 text-xs font-bold tabular-nums text-[#15803d] sm:text-sm">
                              {formatMoney(group.paidByMePaise || 0)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-medium text-[#5e655d] sm:text-[11px]">
                              My expense share
                            </p>
                            <p className="mt-0.5 text-xs font-bold tabular-nums text-[#232824] sm:text-sm">
                              {formatMoney(group.mySharePaise || 0)}
                            </p>
                          </div>
                        </div>

                        <p className="mt-3 hidden text-sm font-semibold text-[#455e4c] sm:mt-3.5 sm:block">
                          View group →
                        </p>
                      </Link>
                    );
                  })}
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
