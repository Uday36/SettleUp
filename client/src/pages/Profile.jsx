import { useRef, useState } from "react";
import { Camera, CheckCircle2, KeyRound, Trash2, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  deleteAvatar,
  updateProfile,
  uploadAvatar,
} from "../services/userService";
import UserAvatar from "../components/UserAvatar";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 5 * 1024 * 1024;

function Profile() {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef(null);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");
    setSuccess("");

    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setError("Profile image must be smaller than 5 MB.");
      return;
    }

    try {
      setAvatarBusy(true);
      const result = await uploadAvatar(file);
      updateUser(result.user);
      setSuccess("Profile picture updated.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to upload profile picture"
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setError("");
    setSuccess("");

    try {
      setAvatarBusy(true);
      const result = await deleteAvatar();
      updateUser(result.user);
      setSuccess("Profile picture removed.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to remove profile picture"
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!profileForm.name.trim() || !profileForm.email.trim()) {
      setError("Name and email are required.");
      return;
    }

    try {
      setSavingProfile(true);
      const result = await updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
      });
      updateUser(result.user);
      setSuccess("Account details saved.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update account details"
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (passwordForm.newPassword.length < 6) {
      setError("New password must contain at least 6 characters.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    try {
      setSavingPassword(true);
      const result = await updateProfile({
        name: user?.name || profileForm.name.trim(),
        email: user?.email || profileForm.email.trim(),
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      updateUser(result.user);
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setSuccess("Password updated successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update password");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto max-w-4xl px-5 py-10">
        <div>
          <p className="text-sm text-slate-500">Account settings</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">
            Your profile
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Update your profile picture, personal details, and password.
          </p>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#bbf7d0] bg-emerald-50 px-4 py-3 text-sm font-medium text-[#166534]">
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        {/* Profile picture card */}
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <UserAvatar user={user} size="xl" />

              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {user?.name || "SettleUp user"}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">{user?.email}</p>
                {user?.createdAt && (
                  <p className="mt-1 text-xs text-[#5e655d]">
                    Member since{" "}
                    {new Date(user.createdAt).toLocaleDateString("en-IN", {
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                className="hidden"
              />

              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                <Camera size={16} />
                <span>
                  {avatarBusy
                    ? "Uploading..."
                    : user?.avatarUrl
                      ? "Change photo"
                      : "Upload photo"}
                </span>
              </button>

              {user?.avatarUrl && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#fecaca] bg-[#fffafa] px-4 py-2.5 text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50"
                >
                  <Trash2 size={15} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Personal info & security */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleProfileSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center gap-2">
              <User size={18} className="text-[#455e4c]" />
              <h2 className="text-lg font-semibold text-slate-900">
                Personal details
              </h2>
            </div>

            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-sm font-medium text-[#343a35]"
              >
                Full name
              </label>
              <input
                id="profile-name"
                value={profileForm.name}
                onChange={(e) =>
                  setProfileForm((prev) => ({ ...prev, name: e.target.value }))
                }
                maxLength={60}
                required
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-sm font-medium text-[#343a35]"
              >
                Email address
              </label>
              <input
                id="profile-email"
                type="email"
                value={profileForm.email}
                onChange={(e) =>
                  setProfileForm((prev) => ({ ...prev, email: e.target.value }))
                }
                required
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {savingProfile ? "Saving..." : "Save changes"}
            </button>
          </form>

          <form
            onSubmit={handlePasswordSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center gap-2">
              <KeyRound size={18} className="text-[#455e4c]" />
              <h2 className="text-lg font-semibold text-slate-900">
                Change password
              </h2>
            </div>

            <div>
              <label
                htmlFor="current-password"
                className="mb-1.5 block text-sm font-medium text-[#343a35]"
              >
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    currentPassword: e.target.value,
                  }))
                }
                required
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-sm font-medium text-[#343a35]"
              >
                New password
              </label>
              <input
                id="new-password"
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    newPassword: e.target.value,
                  }))
                }
                minLength={6}
                required
                placeholder="At least 6 characters"
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-sm font-medium text-[#343a35]"
              >
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    confirmPassword: e.target.value,
                  }))
                }
                minLength={6}
                required
                className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {savingPassword ? "Updating..." : "Update password"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export default Profile;
