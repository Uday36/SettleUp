import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Users, Trash2, UserPlus, Pencil } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import ExpenseManager from "../components/ExpenseManager";
import GroupBalanceSummary from "../components/GroupBalanceSummary";
import UserAvatar from "../components/UserAvatar";

import {
  getGroup,
  updateGroup,
  deleteGroup,
  addMember,
  removeMember,
} from "../services/groupService";

function GroupDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState("");

  const [form, setForm] = useState({
    name: "",
    description: "",
  });
  const [balanceRefreshKey, setBalanceRefreshKey] = useState(0);

  const triggerBalanceRefresh = useCallback(() => {
    setBalanceRefreshKey((prev) => prev + 1);
  }, []);

  const getUserId = (value) => {
    if (!value) return "";
    return typeof value === "object" ? value._id : value;
  };

  const currentUserId = getUserId(user?.id || user?._id);

  const loadGroup = useCallback(async () => {
    try {
      setError("");

      const data = await getGroup(id);

      setGroup(data);

      setForm({
        name: data.name,
        description: data.description || "",
      });
    } catch (error) {
      setError(error.response?.data?.message || "Unable to load group");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // Load group details when the route group ID changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGroup();
  }, [loadGroup]);

  const isAdmin =
    getUserId(group?.createdBy) === currentUserId ||
    Boolean(
      group?.members?.some(
        (member) =>
          getUserId(member.user) === currentUserId && member.role === "admin"
      )
    );

  const removedSet = new Set(
    (group?.removedBy || []).map((memberId) => String(getUserId(memberId)))
  );

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await updateGroup(id, form);
      setEditing(false);
      await loadGroup();
    } catch (error) {
      setError(error.response?.data?.message || "Unable to update group");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      "Remove this group from your account? All settlements must be completed, and your Activity history will be preserved."
    );

    if (!confirmed) return;

    try {
      setError("");
      await deleteGroup(id);
      navigate("/groups", { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || "Unable to remove group");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      await addMember(id, email);
      setEmail("");
      await loadGroup();
      triggerBalanceRefresh();
    } catch (error) {
      setError(error.response?.data?.message || "Unable to add member");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async (memberId) => {
    const confirmed = window.confirm(
      "Are you sure you want to remove this member?"
    );

    if (!confirmed) return;

    try {
      await removeMember(id, memberId);
      await loadGroup();
      triggerBalanceRefresh();
    } catch (error) {
      setError(error.response?.data?.message || "Unable to remove member");
    }
  };

  if (loading) {
    return <div className="p-10 text-center">Loading group...</div>;
  }

  if (!group) {
    return (
      <div className="p-10 text-center">
        <p>{error || "Group not found"}</p>

        <Link to="/groups" className="mt-4 inline-block underline">
          Back to groups
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-6 py-5">
          <Link
            to="/groups"
            className="flex items-center gap-2 text-sm text-slate-500"
          >
            <ArrowLeft size={18} />
            Back to groups
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-10">
        <div className="mb-3 sm:hidden">
          <Link
            to="/groups"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#343a35]"
          >
            <ArrowLeft size={14} />
            Back to groups
          </Link>
        </div>

        {error && (
          <p className="mb-4 rounded-xl bg-red-50 p-3.5 text-xs text-red-600 sm:mb-6 sm:rounded-lg sm:p-4 sm:text-sm">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold sm:text-3xl">{group.name}</h1>

            <p className="mt-1.5 text-sm text-slate-500 sm:mt-2">
              {group.description || "No description added"}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 sm:mt-3 sm:text-sm">
              <UserAvatar user={group.createdBy} size="xs" />
              <span>Created by {group.createdBy?.name || "Unknown"}</span>
              {getUserId(group.createdBy) === currentUserId && (
                <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[11px] font-semibold text-[#3a5241]">
                  You
                </span>
              )}
            </div>
          </div>

          <div className="flex w-full gap-2.5 sm:w-auto sm:gap-2">
            {isAdmin && (
              <button
                onClick={() => setEditing(!editing)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#fbfbf8] px-4 py-2.5 text-sm font-medium text-[#2b312c] hover:bg-[#f1f3ee] sm:flex-initial sm:rounded-lg"
              >
                <Pencil size={15} className="sm:size-4" />
                Edit group
              </button>
            )}

            <button
              onClick={handleDelete}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#fecaca] bg-[#fffafa] px-4 py-2.5 text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2] sm:flex-initial sm:rounded-lg"
            >
              <Trash2 size={15} className="sm:size-4" />
              Remove group
            </button>
          </div>
        </div>

        {editing && isAdmin && (
          <form
            onSubmit={handleUpdate}
            className="mt-5 max-w-xl space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 sm:mt-8 sm:space-y-4 sm:rounded-xl sm:p-6"
          >
            <h2 className="text-base font-semibold sm:text-lg">Edit group details</h2>

            <input
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              required
              maxLength={60}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm sm:rounded-lg sm:px-4 sm:py-3 sm:text-base"
              placeholder="Group name"
            />

            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              maxLength={250}
              rows={3}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm sm:rounded-lg sm:px-4 sm:py-3 sm:text-base"
              placeholder="Description"
            />

            <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
              <button
                disabled={saving}
                className="w-full rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 sm:w-auto sm:rounded-lg sm:text-base"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-full rounded-xl border border-slate-200 bg-[#fbfbf8] px-5 py-2.5 text-sm font-medium text-[#2b312c] hover:bg-[#f1f3ee] sm:w-auto sm:rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:mt-10 sm:rounded-xl sm:p-6">
          <div className="flex items-center gap-2.5 sm:gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#e9efea] text-[#455e4c] sm:size-auto sm:rounded-none sm:bg-transparent sm:text-current">
              <Users size={16} className="sm:size-5" />
            </span>

            <h2 className="text-base font-semibold sm:text-xl">
              Members ({group.members.length})
            </h2>
          </div>

          {isAdmin && (
            <form
              onSubmit={handleAddMember}
              className="mt-4 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:gap-3"
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter registered user's email"
                required
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm sm:rounded-lg sm:px-4 sm:py-3 sm:text-base"
              />

              <button
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 sm:rounded-lg sm:py-3 sm:text-base"
              >
                <UserPlus size={16} className="sm:size-[17px]" />
                Add member
              </button>
            </form>
          )}

          <div className="mt-4 divide-y divide-slate-100 sm:mt-6">
            {group.members.map((member) => {
              const memberUser = member.user;
              const memberId = getUserId(memberUser);
              const isCreator =
                memberId === getUserId(group.createdBy);
              const hasRemovedGroup = removedSet.has(String(memberId));

              return (
                <div
                  key={memberId}
                  className="flex items-center justify-between gap-2.5 py-3 sm:gap-3 sm:py-4"
                >
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <UserAvatar user={memberUser} size="md" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-medium sm:gap-2 sm:text-base">
                        <span className="truncate">{memberUser.name}</span>
                        {memberId === currentUserId && (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[10px] font-semibold text-[#3a5241] sm:text-[11px]">
                            You
                          </span>
                        )}
                        {hasRemovedGroup && (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-[#f1f3ee] px-2 py-0.5 text-[10px] font-medium text-[#5e655d] sm:text-[11px]">
                            Left
                          </span>
                        )}
                      </p>

                      <p className="truncate text-xs text-slate-500 sm:text-sm">
                        {memberUser.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:px-3 sm:py-1 sm:text-xs ${
                        isCreator
                          ? "bg-[#e6f0e8] text-[#2e4d38]"
                          : "bg-[#f1f3ee] text-[#4b554c]"
                      }`}
                    >
                      {isCreator ? "Admin" : "Member"}
                    </span>

                    {isAdmin && !isCreator && (
                      <button
                        onClick={() => handleRemoveMember(memberId)}
                        className="rounded-lg border border-[#fecaca] bg-[#fffafa] px-2.5 py-1 text-xs font-medium text-[#b91c1c] hover:bg-[#fef2f2] sm:border-0 sm:bg-transparent sm:p-0 sm:text-sm sm:hover:bg-transparent sm:hover:text-[#991b1b] sm:hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Phase 4: Expense Management */}
        <ExpenseManager
          key={`${group._id}-${group.members
            .map((member) => getUserId(member.user))
            .join("-")}-${removedSet.size}`}
          group={group}
          onExpensesChanged={triggerBalanceRefresh}
        />

        <GroupBalanceSummary
          key={group._id}
          group={group}
          refreshTrigger={balanceRefreshKey}
        />
      </main>
    </div>
  );
}

export default GroupDetails;