import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { History } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getActivities } from "../services/dashboardService";
import ActivityRow from "../components/ActivityRow";

const ACTIVITY_PAGE_LIMIT = 20;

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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Activity</h1>
            <p className="mt-2 text-sm text-slate-500">
              Your expenses, settlements, and group updates from the last 90 days.
            </p>
          </div>

          <Link
            to="/groups"
            className="text-sm font-semibold text-[#455e4c] hover:text-[#2b312c]"
          >
            My groups →
          </Link>
        </div>

        {error && (
          <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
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

        <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="p-8 text-sm text-slate-500">
              Loading activity...
            </div>
          ) : activities.length === 0 ? (
            <div className="p-12 text-center">
              <History size={34} className="mx-auto text-[#5e655d]" />
              <p className="mt-4 font-medium text-slate-800">
                No recent activity in the last 90 days
              </p>
              <p className="mt-1 text-sm text-slate-500">
                New expenses, settlements, and group updates will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activities.map((activity) => (
                <ActivityRow
                  key={activity.id}
                  activity={activity}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}
        </div>

        {pagination.totalPages > 1 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <p className="text-sm text-slate-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} activities)
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-4 py-2 text-sm font-medium text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!pagination.hasMore || loading}
                onClick={() => setPage((prev) => prev + 1)}
                className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-4 py-2 text-sm font-medium text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50"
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
