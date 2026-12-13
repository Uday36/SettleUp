import { useCallback, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import UserAvatar from "./UserAvatar";
import {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
} from "../services/expenseService";

const toPaise = (value, allowZero = false) => {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount < 0 || (!allowZero && amount === 0)) {
    throw new Error("Enter a valid amount");
  }

  return Math.round(amount * 100);
};

const formatMoney = (paise) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(paise / 100);

const getId = (value) =>
  typeof value === "object" ? value?._id : value;

const EXPENSES_PAGE_LIMIT = 5;

const ExpenseManager = ({ group, onExpensesChanged }) => {
  const { user } = useAuth();

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showAllExpenses, setShowAllExpenses] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [splitFilter, setSplitFilter] = useState("");
  const [paidByFilter, setPaidByFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: EXPENSES_PAGE_LIMIT,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });

  const allMembers = (group?.members || []).map((member) => member.user);
  const removedSet = new Set(
    (group?.removedBy || []).map((id) => String(getId(id)))
  );
  const members = allMembers.filter(
    (member) => member && !removedSet.has(String(getId(member)))
  );

  const currentUserId = user?.id || user?._id;
  const groupCreatorId = getId(group?.createdBy);
  const isGroupAdmin =
    groupCreatorId === currentUserId ||
    Boolean(
      group?.members?.some(
        (member) =>
          getId(member.user) === currentUserId && member.role === "admin"
      )
    );

  const [form, setForm] = useState(() => ({
    title: "",
    description: "",
    amount: "",
    paidBy:
      getId(members.find((member) => getId(member) === currentUserId)) ||
      getId(members[0]),
    splitType: "equal",
    participants: members.map(getId),
    values: {},
  }));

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

  const loadExpenses = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = {};
      if (appliedSearch) params.search = appliedSearch;
      if (splitFilter) params.splitType = splitFilter;
      if (paidByFilter) params.paidBy = paidByFilter;
      if (!showAllExpenses) {
        params.page = page;
        params.limit = EXPENSES_PAGE_LIMIT;
      }

      const data = await getExpenses(group._id, params);
      const nextExpenses = data.expenses || [];
      if (!showAllExpenses && nextExpenses.length === 0 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
        return;
      }
      setExpenses(nextExpenses);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not load expenses");
    } finally {
      setLoading(false);
    }
  }, [group._id, appliedSearch, splitFilter, paidByFilter, showAllExpenses, page]);

  useEffect(() => {
    // Fetching remote data is intentionally started after the component mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadExpenses();
  }, [loadExpenses]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: "",
      description: "",
      amount: "",
      paidBy:
        getId(members.find((member) => getId(member) === currentUserId)) ||
        getId(members[0]),
      splitType: "equal",
      participants: members.map(getId),
      values: {},
    });
  };

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const toggleParticipant = (memberId) => {
    setForm((previous) => {
      const selected = previous.participants.includes(memberId);

      return {
        ...previous,
        participants: selected
          ? previous.participants.filter((id) => id !== memberId)
          : [...previous.participants, memberId],
      };
    });
  };

  const updateParticipantValue = (memberId, value) => {
    setForm((previous) => ({
      ...previous,
      values: {
        ...previous.values,
        [memberId]: value,
      },
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      if (!form.title.trim()) {
        throw new Error("Enter an expense title");
      }

      if (!form.paidBy) {
        throw new Error("Select who paid");
      }

      if (!form.participants.length) {
        throw new Error("Select at least one participant");
      }

      const amountPaise = toPaise(form.amount);

      const participants = form.participants.map((memberId) => {
        if (form.splitType === "exact") {
          return {
            user: memberId,
            amountPaise: toPaise(form.values[memberId] || "0", true),
          };
        }

        if (form.splitType === "percentage") {
          const percentage = Number(form.values[memberId]);

          if (
            !Number.isFinite(percentage) ||
            percentage < 0 ||
            percentage > 100
          ) {
            throw new Error("Enter valid participant percentages");
          }

          return {
            user: memberId,
            percentageBasisPoints: Math.round(percentage * 100),
          };
        }

        return { user: memberId };
      });

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        amountPaise,
        paidBy: form.paidBy,
        splitType: form.splitType,
        participants,
      };

      if (editingId) {
        await updateExpense(editingId, payload);
      } else {
        await createExpense(group._id, payload);
      }

      resetForm();
      await loadExpenses();
      onExpensesChanged?.();
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (expense) => {
    const participantIds = expense.participants.map((item) =>
      getId(item.user)
    );

    const values = {};

    expense.participants.forEach((item) => {
      if (expense.splitType === "exact") {
        values[getId(item.user)] = (item.amountPaise / 100).toFixed(2);
      }

      if (expense.splitType === "percentage") {
        values[getId(item.user)] = (
          item.percentageBasisPoints / 100
        ).toFixed(2);
      }
    });

    setEditingId(expense._id);

    setForm({
      title: expense.title,
      description: expense.description || "",
      amount: (expense.amountPaise / 100).toFixed(2),
      paidBy: getId(expense.paidBy),
      splitType: expense.splitType,
      participants: participantIds,
      values,
    });

    setError("");
  };

  const handleDelete = async (expenseId) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) {
      return;
    }

    try {
      setError("");
      await deleteExpense(expenseId);
      if (editingId === expenseId) resetForm();
      setExpenses((prev) => prev.filter((item) => item._id !== expenseId));
      await loadExpenses();
      onExpensesChanged?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete expense");
    }
  };

  const canManage = (expense) =>
    getId(expense.createdBy) === currentUserId || isGroupAdmin;

  return (
    <section className="mt-6 space-y-5 sm:mt-8 sm:space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900 sm:text-2xl">Expenses</h2>
        <p className="mt-1 text-xs text-gray-500 sm:text-sm">
          Track group spending and split expenses between members.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700 sm:rounded-lg sm:text-sm">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-3.5 rounded-2xl border border-gray-200 bg-white p-4 sm:space-y-4 sm:rounded-xl sm:p-5"
      >
        <h3 className="text-base font-semibold sm:text-lg">
          {editingId ? "Edit expense" : "Add an expense"}
        </h3>

        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#343a35] sm:text-sm">Expense title</label>
            <input
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="e.g. Dinner"
              maxLength={100}
              required
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm sm:rounded-lg sm:text-base"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#343a35] sm:text-sm">Amount (₹)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(e) => updateField("amount", e.target.value)}
              placeholder="1000.00"
              required
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm sm:rounded-lg sm:text-base"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#343a35] sm:text-sm">Description</label>
          <input
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Optional description"
            maxLength={250}
            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm sm:rounded-lg sm:text-base"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#343a35] sm:text-sm">Paid by</label>
            <select
              value={form.paidBy}
              onChange={(e) => updateField("paidBy", e.target.value)}
              required
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm sm:rounded-lg sm:text-base"
            >
              <option value="">Select payer</option>
              {members.map((member) => (
                <option key={getId(member)} value={getId(member)}>
                  {member.name}
                  {getId(member) === currentUserId ? " (You)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#343a35] sm:text-sm">Split method</label>
            <select
              value={form.splitType}
              onChange={(e) => updateField("splitType", e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm sm:rounded-lg sm:text-base"
            >
              <option value="equal">Equal split</option>
              <option value="exact">Exact amounts</option>
              <option value="percentage">Percentage split</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#343a35] sm:mb-2 sm:text-sm">Participants</label>

          <div className="space-y-2.5 rounded-xl bg-gray-50 p-3 sm:space-y-3 sm:rounded-lg">
            {members.map((member) => {
              const memberId = getId(member);
              const selected = form.participants.includes(memberId);

              return (
                <div
                  key={memberId}
                  className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <label className="flex items-center gap-2 text-sm font-medium text-[#2b312c]">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleParticipant(memberId)}
                      className="min-h-0 size-4 accent-[#5d7665]"
                    />
                    <UserAvatar user={member} size="xs" />
                    <span>{member.name}</span>
                    {memberId === currentUserId && (
                      <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                        You
                      </span>
                    )}
                  </label>

                  {selected && form.splitType !== "equal" && (
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.values[memberId] || ""}
                        onChange={(e) =>
                          updateParticipantValue(memberId, e.target.value)
                        }
                        placeholder={
                          form.splitType === "exact" ? "Amount ₹" : "Percent %"
                        }
                        className="w-24 rounded-lg border border-gray-300 px-2 py-1.5 text-sm sm:w-28"
                      />
                      <span className="text-xs font-semibold text-[#4e564f]">
                        {form.splitType === "exact" ? "₹" : "%"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50 sm:w-auto sm:rounded-lg"
          >
            {saving ? "Saving..." : editingId ? "Update expense" : "Add expense"}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="w-full rounded-xl border border-slate-200 bg-[#fbfbf8] px-5 py-2.5 text-sm font-medium text-[#2b312c] hover:bg-[#f1f3ee] sm:w-auto sm:rounded-lg"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-gray-900 sm:text-lg">
            Recent expenses
          </h3>

          {(pagination.total > EXPENSES_PAGE_LIMIT || showAllExpenses) && (
            <button
              type="button"
              onClick={() => {
                setShowAllExpenses((prev) => !prev);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-3 py-1.5 text-xs font-semibold text-[#3f5847] transition hover:bg-[#f1f3ee] hover:text-[#2b312c]"
            >
              {showAllExpenses
                ? "Show Less"
                : `View All (${pagination.total})`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="relative col-span-2 sm:min-w-[200px] sm:flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search expenses..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-500 sm:rounded-lg"
            />
          </div>

          <select
            value={splitFilter}
            onChange={(e) => {
              setSplitFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by split type"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#2b312c] outline-none focus:border-slate-500 sm:w-auto sm:rounded-lg"
          >
            <option value="">All splits</option>
            <option value="equal">Equal</option>
            <option value="exact">Exact</option>
            <option value="percentage">Percentage</option>
          </select>

          <select
            value={paidByFilter}
            onChange={(e) => {
              setPaidByFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by payer"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#2b312c] outline-none focus:border-slate-500 sm:w-auto sm:rounded-lg"
          >
            <option value="">All payers</option>
            {allMembers.map((member) => (
              <option key={getId(member)} value={getId(member)}>
                {member?.name || "Member"}
              </option>
            ))}
          </select>

          {(searchInput || splitFilter || paidByFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setAppliedSearch("");
                setSplitFilter("");
                setPaidByFilter("");
                setPage(1);
              }}
              className="col-span-2 rounded-xl border border-slate-200 bg-[#fbfbf8] px-3 py-2 text-xs font-semibold text-[#2b312c] hover:bg-[#f1f3ee] sm:col-span-1 sm:rounded-lg"
            >
              Clear
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Loading expenses...</p>
        ) : expenses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cfd4ca] bg-white p-8 text-center text-sm text-gray-500">
            {appliedSearch || splitFilter || paidByFilter
              ? "No expenses match your search or filters."
              : "No expenses yet. Add your first group expense above."}
          </div>
        ) : (
          <>
            {expenses.map((expense) => (
            <article
              key={expense._id}
              className="rounded-2xl border border-gray-200 bg-white p-4 sm:rounded-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h4 className="truncate font-semibold text-gray-900">
                    {expense.title}
                  </h4>
                  {expense.description && (
                    <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                      {expense.description}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[#4e564f] sm:gap-2">
                    <UserAvatar user={expense.paidBy} size="xs" />
                    <span className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                      <span className="font-semibold text-[#343a35]">Paid by</span>
                      <span>{expense.paidBy?.name || "Unknown"}</span>
                      {getId(expense.paidBy) === currentUserId && (
                        <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                          You
                        </span>
                      )}
                      <span>·</span>
                      <span>{new Date(expense.createdAt).toLocaleDateString("en-IN")}</span>
                    </span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-base font-bold tabular-nums text-gray-900 sm:text-lg sm:font-semibold">
                    {formatMoney(expense.amountPaise)}
                  </p>
                  <span className="mt-0.5 inline-flex items-center rounded-md bg-[#f1f3ee] px-2 py-0.5 text-[11px] font-medium capitalize text-[#455046] sm:mt-0 sm:text-xs">
                    {expense.splitType} split
                  </span>
                </div>
              </div>

              <div className="mt-3 border-t border-[#eceee7] pt-3 sm:mt-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#5a6159] sm:text-xs">
                  Individual shares
                </p>

                <div className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
                  {expense.participants.map((participant) => (
                    <div
                      key={getId(participant.user)}
                      className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-[#4a524b]">
                        <UserAvatar user={participant.user} size="xs" />
                        <span className="truncate">{participant.user?.name || "Member"}</span>
                        {getId(participant.user) === currentUserId && (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241]">
                            You
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-gray-900">
                        {formatMoney(participant.amountPaise)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {canManage(expense) && (
                <div className="mt-3 flex gap-2.5 border-t border-[#eceee7] pt-3 sm:mt-4 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => handleEdit(expense)}
                    className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-3 py-1.5 text-xs font-semibold text-[#3f5847] hover:bg-[#f1f3ee] sm:border-0 sm:bg-transparent sm:p-0 sm:text-sm sm:hover:bg-transparent sm:hover:text-[#2b312c] sm:hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(expense._id)}
                    className="rounded-lg border border-[#fecaca] bg-[#fffafa] px-3 py-1.5 text-xs font-semibold text-[#b91c1c] hover:bg-[#fef2f2] sm:border-0 sm:bg-transparent sm:p-0 sm:text-sm sm:hover:bg-transparent sm:hover:text-[#991b1b] sm:hover:underline"
                  >
                    Delete
                  </button>
                </div>
              )}
            </article>
          ))}

            {!showAllExpenses && pagination.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs font-medium text-slate-500">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} expenses)
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-3 py-1.5 text-xs font-semibold text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!pagination.hasMore}
                    onClick={() => setPage((prev) => prev + 1)}
                    className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-3 py-1.5 text-xs font-semibold text-[#2b312c] transition hover:bg-[#f1f3ee] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default ExpenseManager;