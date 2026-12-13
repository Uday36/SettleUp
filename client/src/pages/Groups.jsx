import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Users, ArrowRight, X } from "lucide-react";

import { getGroups, createGroup } from "../services/groupService";

const GROUPS_PAGE_LIMIT = 6;

function Groups() {
  const [groups, setGroups] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: GROUPS_PAGE_LIMIT,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  const [form, setForm] = useState({
    name: "",
    description: "",
  });

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const searchMountedRef = useRef(false);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!searchMountedRef.current) {
      searchMountedRef.current = true;
      return;
    }
    if (trimmed === appliedSearch) return;

    const timer = setTimeout(() => {
      setAppliedSearch(trimmed);
      setPage(1);
    }, 250);

    return () => clearTimeout(timer);
  }, [searchInput, appliedSearch]);

  const loadGroups = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = { page, limit: GROUPS_PAGE_LIMIT };
      if (appliedSearch) params.search = appliedSearch;

      const data = await getGroups(params);
      setGroups(data.groups || []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load groups");
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, page]);

  useEffect(() => {
    // Fetch the user's groups on page entry or filter/page change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGroups();
  }, [loadGroups]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await createGroup(form);
      setForm({ name: "", description: "" });
      setShowForm(false);
      setSearchInput("");
      setAppliedSearch("");
      setPage(1);
      await loadGroups();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create group");
    } finally {
      setSaving(false);
    }
  };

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
            Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-center justify-between gap-3 sm:flex-wrap sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Your Groups
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:mt-2 sm:text-base">
              Manage your shared expense groups.
            </p>
          </div>

          <button
            onClick={() => setShowForm(!showForm)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#343a35] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#465c4e] active:scale-[0.98] sm:gap-2 sm:rounded-lg sm:bg-slate-900 sm:px-4 sm:py-3 sm:text-sm sm:font-medium sm:hover:bg-slate-700"
          >
            <Plus size={16} className="sm:size-[18px]" />
            <span className="sm:hidden">New group</span>
            <span className="hidden sm:inline">Create group</span>
          </button>
        </div>

        {error && (
          <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-600 sm:mt-6 sm:rounded-lg">
            {error}
          </p>
        )}

        <div className="mt-4 sm:mt-6">
          <div className="relative w-full sm:max-w-md">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search groups by name or description..."
              className="w-full rounded-xl border border-slate-200/90 bg-white py-2.5 pl-10 pr-9 text-sm outline-none focus:border-slate-500 sm:rounded-lg"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear group search"
                onClick={() => {
                  setSearchInput("");
                  setAppliedSearch("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mt-8 max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-lg font-semibold">New group</h2>

            <input
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              placeholder="Group name"
              maxLength={60}
              required
              className="w-full rounded-lg border border-slate-200 px-4 py-3 outline-none focus:border-slate-500"
            />

            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Description (optional)"
              maxLength={250}
              rows={3}
              className="w-full resize-none rounded-lg border border-slate-200 px-4 py-3 outline-none focus:border-slate-500"
            />

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create group"}
              </button>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-5 py-2.5 text-sm font-medium text-[#2b312c] hover:bg-[#f1f3ee]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="mt-10 text-slate-500">Loading groups...</p>
        ) : groups.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-[#cfd4ca] bg-white p-12 text-center">
            <Users size={36} className="mx-auto text-[#5e655d]" />
            <h2 className="mt-4 text-lg font-semibold">
              {appliedSearch ? "No matching groups" : "No groups yet"}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {appliedSearch
                ? "Try another search keyword or clear your search filter."
                : "Create your first group to start sharing expenses."}
            </p>
          </div>
        ) : (
          <>
            <div className="mt-5 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {groups.map((group) => (
                <Link
                  key={group._id}
                  to={`/groups/${group._id}`}
                  className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(30,36,31,0.04)] transition active:scale-[0.99] hover:border-[#b7bfb2] hover:shadow-sm sm:block sm:rounded-xl sm:p-6 sm:shadow-none"
                >
                  <div className="flex shrink-0 items-center justify-between sm:w-full">
                    <div className="rounded-xl bg-[#edf2eb] p-2.5 text-[#455e4c] sm:rounded-lg sm:p-3">
                      <Users size={20} className="sm:size-[21px]" />
                    </div>
                    <ArrowRight
                      size={18}
                      className="hidden text-[#5e655d] sm:block"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold text-slate-900 sm:mt-5 sm:text-lg">
                      {group.name}
                    </h3>

                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 sm:mt-2 sm:line-clamp-2 sm:text-sm">
                      {group.description || "No description added"}
                    </p>

                    <span className="mt-2 inline-flex items-center rounded-full bg-[#f3f5f0] px-2.5 py-0.5 text-[11px] font-semibold text-[#455e4c] sm:mt-5 sm:bg-transparent sm:p-0 sm:text-sm sm:font-medium">
                      {group.members.length}{" "}
                      {group.members.length === 1 ? "member" : "members"}
                    </span>
                  </div>

                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#f6f7f3] text-[#4e564f] sm:hidden">
                    <ArrowRight size={15} />
                  </span>
                </Link>
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                <p className="text-sm text-slate-500">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} groups)
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-4 py-2 text-sm font-medium text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!pagination.hasMore}
                    onClick={() => setPage((prev) => prev + 1)}
                    className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-4 py-2 text-sm font-medium text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default Groups;