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
    getUserId(group?.createdBy) === currentUserId;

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
      "Are you sure you want to delete this group?"
    );

    if (!confirmed) return;

    try {
      await deleteGroup(id);
      navigate("/groups", { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || "Unable to delete group");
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

      <main className="mx-auto max-w-6xl px-6 py-10">
        {error && (
          <p className="mb-6 rounded-lg bg-red-50 p-4 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">{group.name}</h1>

            <p className="mt-2 text-slate-500">
              {group.description || "No description added"}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <UserAvatar user={group.createdBy} size="xs" />
              <span>Created by {group.createdBy?.name || "Unknown"}</span>
              {getUserId(group.createdBy) === currentUserId && (
                <span className="inline-flex items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[11px] font-semibold text-[#3a5241]">
                  You
                </span>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setEditing(!editing)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#fbfbf8] px-4 py-2.5 text-sm font-medium text-[#2b312c] hover:bg-[#f1f3ee]"
              >
                <Pencil size={16} />
                Edit group
              </button>

              <button
                onClick={handleDelete}
                className="flex items-center gap-2 rounded-lg border border-[#fecaca] bg-[#fffafa] px-4 py-2.5 text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2]"
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>
          )}
        </div>

        {editing && isAdmin && (
          <form
            onSubmit={handleUpdate}
            className="mt-8 max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 className="font-semibold">Edit group details</h2>

            <input
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              required
              maxLength={60}
              className="w-full rounded-lg border border-slate-200 px-4 py-3"
              placeholder="Group name"
            />

            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              maxLength={250}
              rows={3}
              className="w-full rounded-lg border border-slate-200 px-4 py-3"
              placeholder="Description"
            />

            <div className="flex gap-3">
              <button
                disabled={saving}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-slate-200 bg-[#fbfbf8] px-5 py-2.5 text-sm font-medium text-[#2b312c] hover:bg-[#f1f3ee]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <section className="mt-10 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <Users size={20} />

            <h2 className="text-xl font-semibold">
              Members ({group.members.length})
            </h2>
          </div>

          {isAdmin && (
            <form
              onSubmit={handleAddMember}
              className="mt-6 flex flex-col gap-3 sm:flex-row"
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter registered user's email"
                required
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-4 py-3"
              />

              <button
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-white disabled:opacity-50"
              >
                <UserPlus size={17} />
                Add member
              </button>
            </form>
          )}

          <div className="mt-6 divide-y divide-slate-100">
            {group.members.map((member) => {
              const memberUser = member.user;
              const memberId = getUserId(memberUser);
              const isCreator =
                memberId === getUserId(group.createdBy);

              return (
                <div
                  key={memberId}
                  className="flex items-center justify-between gap-3 py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar user={memberUser} size="md" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-medium">
                        <span className="truncate">{memberUser.name}</span>
                        {memberId === currentUserId && (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-[#e9efea] px-2 py-0.5 text-[11px] font-semibold text-[#3a5241]">
                            You
                          </span>
                        )}
                      </p>

                      <p className="truncate text-sm text-slate-500">
                        {memberUser.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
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
                        className="text-sm font-medium text-[#b91c1c] hover:text-[#991b1b] hover:underline"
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
            .join("-")}`}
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