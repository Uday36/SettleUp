import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { History } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getActivities } from "../services/dashboardService";
import ActivityRow from "../components/ActivityRow";

const ACTIVITY_PAGE_LIMIT = 20;

const getDateBucketLabel = (dateValue) => {
  const date = new Date(dateValue);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round((startOfToday - startOfTarget) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

function Activity() {
  const { user } = useAuth();
  const [activities, setActivities] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: ACTIVITY_PAGE_LIMIT,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentUserId = String(user?.id || user?._id || "");

  const loadActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getActivities({ page, limit: ACTIVITY_PAGE_LIMIT });
      setActivities(data.activities || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load activity");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    // Load the user's paginated 90-day activity history on page entry.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadActivities();
  }, [loadActivities]);

  const groupedTimeline = useMemo(() => {
    const groups = [];
    const byLabel = new Map();

    for (const item of activities) {
      const label = getDateBucketLabel(item.createdAt);
      if (!byLabel.has(label)) {
        const bucket = { label, items: [] };
        byLabel.set(label, bucket);
        groups.push(bucket);
      }
      byLabel.get(label).items.push(item);
    }

    return groups;
  }, [activities]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link to="/dashboard" className="text-2xl font-bold">
            SettleUp
          </Link>

          <Link
            to="/dashboard"
            className="text-sm text-slate-500 hover:text-slate-900"
          >
            Overview
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Activity
              </h1>
              <span className="rounded-full bg-[#edf2eb] px-2.5 py-0.5 text-[11px] font-semibold text-[#3a5241]">
                Last 90 days
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 sm:mt-2 sm:text-sm">
              Expenses, settlements, and group updates across your account.
            </p>
          </div>

          <Link
            to="/groups"
            className="hidden text-sm font-semibold text-[#455e4c] hover:text-[#2b312c] sm:inline"
          >
            My groups →
          </Link>
        </div>

        {error && (
          <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:mt-6">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadActivities}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 text-sm text-slate-500 sm:mt-8 sm:rounded-xl sm:p-8">
            Loading activity...
          </div>
        ) : activities.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-10 text-center sm:mt-8 sm:rounded-xl sm:p-12">
            <History size={34} className="mx-auto text-[#5e655d]" />
            <p className="mt-4 font-medium text-slate-800">
              No recent activity in the last 90 days
            </p>
            <p className="mt-1 text-sm text-slate-500">
              New expenses, settlements, and group updates will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-5 sm:mt-8 sm:space-y-6">
            {groupedTimeline.map((bucket) => (
              <section key={bucket.label}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#5e665f]">
                    {bucket.label}
                  </h2>
                  <span className="text-[11px] font-medium text-[#707871]">
                    {bucket.items.length}{" "}
                    {bucket.items.length === 1 ? "event" : "events"}
                  </span>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(30,36,31,0.04)] sm:rounded-xl sm:shadow-none">
                  <div className="divide-y divide-slate-100">
                    {bucket.items.map((activity) => (
                      <ActivityRow
                        key={activity.id}
                        activity={activity}
                        currentUserId={currentUserId}
                      />
                    ))}
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} activities)
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="rounded-xl border border-slate-200 bg-[#fbfbf8] px-4 py-2 text-xs font-semibold text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50 sm:rounded-lg sm:text-sm sm:font-medium"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!pagination.hasMore || loading}
                onClick={() => setPage((prev) => prev + 1)}
                className="rounded-xl border border-slate-200 bg-[#fbfbf8] px-4 py-2 text-xs font-semibold text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50 sm:rounded-lg sm:text-sm sm:font-medium"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Activity;
