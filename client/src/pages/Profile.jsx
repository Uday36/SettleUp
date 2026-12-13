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
      <main className="mx-auto max-w-4xl px-4 py-5 sm:px-5 sm:py-10">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 sm:text-sm sm:normal-case sm:tracking-normal">
            Account settings
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            Your profile
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 sm:mt-2 sm:text-sm">
            Update your profile picture, personal details, and password.
          </p>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 sm:mt-6 sm:px-4 sm:py-3 sm:text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#bbf7d0] bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-[#166534] sm:mt-6 sm:px-4 sm:py-3 sm:text-sm">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Profile picture card */}
        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:mt-8 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="flex items-center gap-3.5 sm:gap-5">
              <div className="shrink-0 rounded-full ring-2 ring-[#e9efea] sm:ring-0">
                <UserAvatar user={user} size="xl" />
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                  {user?.name || "SettleUp user"}
                </h2>
                <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm">
                  {user?.email}
                </p>
                {user?.createdAt && (
                  <p className="mt-1.5 inline-flex items-center rounded-full bg-[#f1f3ee] px-2.5 py-0.5 text-[11px] font-medium text-[#5e655d] sm:mt-1 sm:rounded-none sm:bg-transparent sm:px-0 sm:py-0 sm:text-xs sm:font-normal">
                    Member since{" "}
                    {new Date(user.createdAt).toLocaleDateString("en-IN", {
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex w-full items-center gap-2.5 sm:w-auto sm:flex-wrap sm:gap-3">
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
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 sm:flex-initial sm:rounded-lg"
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
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#fecaca] bg-[#fffafa] px-4 py-2.5 text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50 sm:flex-initial sm:rounded-lg"
                >
                  <Trash2 size={15} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Personal info & security */}
        <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleProfileSubmit}
            className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 sm:space-y-4 sm:p-6"
          >
            <div className="flex items-center gap-2.5 sm:gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#e9efea] text-[#455e4c] sm:size-auto sm:rounded-none sm:bg-transparent">
                <User size={16} className="sm:size-[18px]" />
              </span>
              <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
                Personal details
              </h2>
            </div>

            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-medium text-[#343a35] sm:text-sm"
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
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm sm:rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-xs font-medium text-[#343a35] sm:text-sm"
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
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm sm:rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 sm:w-auto sm:rounded-lg"
            >
              {savingProfile ? "Saving..." : "Save changes"}
            </button>
          </form>

          <form
            onSubmit={handlePasswordSubmit}
            className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 sm:space-y-4 sm:p-6"
          >
            <div className="flex items-center gap-2.5 sm:gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#e9efea] text-[#455e4c] sm:size-auto sm:rounded-none sm:bg-transparent">
                <KeyRound size={16} className="sm:size-[18px]" />
              </span>
              <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
                Change password
              </h2>
            </div>

            <div>
              <label
                htmlFor="current-password"
                className="mb-1.5 block text-xs font-medium text-[#343a35] sm:text-sm"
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
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm sm:rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-medium text-[#343a35] sm:text-sm"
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
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm sm:rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-xs font-medium text-[#343a35] sm:text-sm"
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
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm sm:rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 sm:w-auto sm:rounded-lg"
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
