import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import api from "../services/api";

const AuthContext = createContext(null);

function LogoutConfirmModal({ onBack, onConfirm }) {
  const backButtonRef = useRef(null);

  useEffect(() => {
    backButtonRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onBack();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onBack]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onBack}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-confirm-title"
        className="w-full max-w-sm rounded-2xl border border-[#e3e7e0] bg-[#fbfbf8] p-5 shadow-xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fee2e2] text-[#b91c1c]">
            <LogOut size={18} />
          </span>

          <div>
            <h2
              id="logout-confirm-title"
              className="text-base font-semibold text-[#232824] sm:text-lg"
            >
              Confirm Logout
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#5e655d]">
              Are you sure you want to log out of your SettleUp account?
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:flex sm:justify-end">
          <button
            ref={backButtonRef}
            type="button"
            onClick={onBack}
            className="rounded-xl border border-[#d8ddd5] bg-white px-4 py-2.5 text-sm font-medium text-[#2b312c] transition hover:bg-[#f1f3ee] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] sm:rounded-lg"
          >
            Back
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-[#b91c1c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#991b1b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91c1c] sm:rounded-lg"
          >
            Confirm Logout
          </button>
        </div>
      </div>
    </div>
  );
}

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!loggingOut || location.pathname !== "/") return;

    const timer = window.setTimeout(() => {
      setLoggingOut(false);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loggingOut, location.pathname]);

  useEffect(() => {
    const checkUser = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/api/auth/me");
        setUser(response.data.user);
      } catch {
        localStorage.removeItem("token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkUser();
  }, []);

  useEffect(() => {
    const syncSession = () => {
      if (!localStorage.getItem("token")) {
        setUser(null);
        setLogoutModalOpen(false);
      }
    };

    window.addEventListener("pageshow", syncSession);
    window.addEventListener("storage", syncSession);
    return () => {
      window.removeEventListener("pageshow", syncSession);
      window.removeEventListener("storage", syncSession);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const response = await api.post("/api/auth/login", {
      email,
      password,
    });

    localStorage.setItem("token", response.data.token);
    setUser(response.data.user);

    return response.data;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const response = await api.post("/api/auth/register", {
      name,
      email,
      password,
    });

    localStorage.setItem("token", response.data.token);
    setUser(response.data.user);

    return response.data;
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser((current) =>
      typeof nextUser === "function" ? nextUser(current) : nextUser
    );
  }, []);

  const requestLogout = useCallback(() => {
    setLogoutModalOpen(true);
  }, []);

  const cancelLogout = useCallback(() => {
    setLogoutModalOpen(false);
  }, []);

  const confirmLogout = useCallback(() => {
    localStorage.removeItem("token");
    setLoggingOut(true);
    setLogoutModalOpen(false);
    setUser(null);
    navigate("/", { replace: true });
  }, [navigate]);

  const value = useMemo(
    () => ({
      user,
      loading,
      loggingOut,
      login,
      register,
      updateUser,
      logout: requestLogout,
    }),
    [user, loading, loggingOut, login, register, updateUser, requestLogout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {logoutModalOpen && (
        <LogoutConfirmModal onBack={cancelLogout} onConfirm={confirmLogout} />
      )}
    </AuthContext.Provider>
  );
};

// This hook shares the context without changing the provider component export.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
