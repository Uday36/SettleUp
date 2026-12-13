
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Wallet } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const from = location.state?.from
    ? `${location.state.from.pathname}${location.state.from.search || ""}`
    : "/dashboard";

  const handleBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate("/", { replace: true });
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(form.email, form.password);
      navigate(from, { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-aside">
        <Link to="/" className="auth-brand">
          <span className="app-brand-mark">
            <Wallet size={20} />
          </span>
          <span>
            settle<span>up</span>
          </span>
        </Link>

        <div className="auth-message">
          <span className="auth-eyebrow">LESS SPLITTING. MORE LIVING.</span>
          <h2>
            Good times are
            <br />
            better <em>shared.</em>
          </h2>
          <p>
            Keep every shared expense in one calm, clear place. Spend time
            together, not sorting out the numbers.
          </p>

          <div className="auth-decoration" aria-hidden="true">
            <div className="decor-card decor-card-back">
              <span>Shared moments</span>
              <strong>₹ 2,450.00</strong>
              <small>Trip to the hills</small>
            </div>

            <div className="decor-card decor-card-front">
              <span className="decor-dot" />
              All settled
              <strong>Looking good.</strong>
              <small>Your group balance is clear</small>
            </div>
          </div>
        </div>

        <span className="auth-aside-footer">
          A little more clarity, together.
        </span>
      </section>

      <section className="auth-form-side">
        <form onSubmit={handleSubmit} className="auth-form">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="mb-6 inline-flex items-center gap-1.5 rounded-lg border border-[#cfd4ca] bg-white px-3 py-1.5 text-xs font-semibold text-[#2b312c] transition hover:bg-[#f1f3ee] min-[681px]:hidden"
          >
            <ArrowLeft size={15} />
            <span>Back</span>
          </button>

          <span className="auth-eyebrow">WELCOME BACK</span>
          <h1>Sign in to SettleUp</h1>
          <p className="auth-subtitle">Pick up right where you left off.</p>

          {error && <p className="auth-error">{error}</p>}

          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
          />

          <button type="submit" disabled={loading} className="auth-submit">
            {loading ? "Signing in..." : "Sign in"}
            <ArrowRight size={17} />
          </button>

          <p className="auth-switch">
            New to SettleUp?{" "}
            <Link to="/register" state={location.state}>
              Create an account
            </Link>
          </p>
        </form>

        <span className="auth-legal">
          Simple shared expenses. Clearer friendships.
        </span>
      </section>
    </main>
  );
}

export default Login;
