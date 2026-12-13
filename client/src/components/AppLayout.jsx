import { useEffect, useRef, useState } from "react";
import {
  Camera,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  User as UserIcon,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { uploadAvatar } from "../services/userService";
import UserAvatar from "./UserAvatar";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 5 * 1024 * 1024;

function AppLayout() {
  const { user, updateUser, logout } = useAuth();
  const location = useLocation();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    // Close the mobile navigation drawer when switching routes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleAvatarClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setAvatarError("");
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setAvatarError("Use JPEG, PNG, or WebP images.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setAvatarError("Image must be under 5 MB.");
      return;
    }

    try {
      setUploading(true);
      setAvatarError("");
      const result = await uploadAvatar(file);
      updateUser(result.user);
    } catch (error) {
      setAvatarError(
        error.response?.data?.message || "Could not upload profile photo."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="app-shell">
      <div
        className={`mobile-sidebar-backdrop${mobileMenuOpen ? " is-open" : ""}`}
        onClick={closeMobileMenu}
        aria-hidden="true"
      />

      <aside className={`app-sidebar${mobileMenuOpen ? " mobile-open" : ""}`}>
        <div className="sidebar-header">
          <NavLink
            to="/dashboard"
            className="app-brand"
            onClick={closeMobileMenu}
          >
            <span className="app-brand-mark">
              <Wallet size={19} />
            </span>
            <span>
              settle<span>up</span>
            </span>
          </NavLink>

          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label="Close navigation menu"
            className="mobile-sidebar-close"
          >
            <X size={18} />
          </button>
        </div>

        <p className="sidebar-caption">WORKSPACE</p>

        <nav className="app-navigation">
          <NavLink
            to="/dashboard"
            end
            onClick={closeMobileMenu}
            className={({ isActive }) =>
              `app-nav-link${isActive ? " active" : ""}`
            }
          >
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </NavLink>

          <NavLink
            to="/groups"
            onClick={closeMobileMenu}
            className={({ isActive }) =>
              `app-nav-link${isActive ? " active" : ""}`
            }
          >
            <Users size={18} />
            <span>My groups</span>
          </NavLink>

          <NavLink
            to="/activity"
            onClick={closeMobileMenu}
            className={({ isActive }) =>
              `app-nav-link${isActive ? " active" : ""}`
            }
          >
            <History size={18} />
            <span>Activity</span>
          </NavLink>

          <NavLink
            to="/profile"
            onClick={closeMobileMenu}
            className={({ isActive }) =>
              `app-nav-link${isActive ? " active" : ""}`
            }
          >
            <UserIcon size={18} />
            <span>Profile</span>
          </NavLink>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="sidebar-note-icon">
              <Sparkles size={15} />
            </span>
            <p>
              Good company, clear expenses. Keep your shared moments simple.
            </p>
          </div>

          {avatarError && (
            <p className="mt-2 rounded-lg bg-[#fef2f2] px-2.5 py-1.5 text-[11px] font-medium text-[#b91c1c]">
              {avatarError}
            </p>
          )}

          <div className="sidebar-user">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Choose profile picture"
            />

            <button
              type="button"
              onClick={handleAvatarClick}
              disabled={uploading}
              title="Click to update profile picture"
              aria-label="Update profile picture"
              className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5d7665]"
            >
              <UserAvatar
                user={user}
                size="md"
                className={uploading ? "opacity-50" : ""}
              />
              <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full border border-white bg-[#5d7665] text-white opacity-90 transition group-hover:scale-110">
                <Camera size={9} />
              </span>
            </button>

            <NavLink
              to="/profile"
              onClick={closeMobileMenu}
              className="user-meta rounded-md px-1 py-0.5 transition-colors hover:bg-white/50"
              title="Open profile settings"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <strong className="truncate">{user?.name || "SettleUp user"}</strong>
                <span className="shrink-0 rounded-full bg-[#d2ded3] px-1.5 py-0.5 text-[9px] font-bold text-[#2f4236]">
                  You
                </span>
              </span>
              <small>{user?.email || "Your account"}</small>
            </NavLink>

            <button
              type="button"
              className="logout-button"
              onClick={() => {
                closeMobileMenu();
                logout();
              }}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              closeMobileMenu();
              logout();
            }}
            className="mobile-drawer-logout"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="mobile-topbar">
          <NavLink to="/dashboard" className="app-brand">
            <span className="app-brand-mark">
              <Wallet size={17} />
            </span>
            <span>
              settle<span>up</span>
            </span>
          </NavLink>

          <button
            type="button"
            className="mobile-menu-button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <Menu size={20} />
          </button>
        </header>

        <Outlet />
      </div>
    </div>
  );
}

export default AppLayout;
