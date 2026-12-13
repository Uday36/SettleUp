
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Wallet } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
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
      await register(form.name, form.email, form.password);
      navigate(from, { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || "Registration failed");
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
          <span className="auth-eyebrow">MAKE ROOM FOR THE MOMENTS</span>
          <h2>
            Share the cost.
            <br />
            <em>Keep the joy.</em>
          </h2>
          <p>
            From everyday plans to big adventures, make shared spending feel
            effortless and transparent for everyone.
          </p>

          <div className="auth-decoration" aria-hidden="true">
            <div className="decor-card decor-card-back">
              <span>Your next plan</span>
              <strong>Everyone in.</strong>
              <small>One place for shared expenses</small>
            </div>

            <div className="decor-card decor-card-front">
              <span className="decor-dot" />
              Less hassle
              <strong>More together.</strong>
              <small>Keep the good stuff in focus</small>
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

          <span className="auth-eyebrow">GET STARTED</span>
          <h1>Create your account</h1>
          <p className="auth-subtitle">
            A clearer way to manage shared expenses.
          </p>

          {error && <p className="auth-error">{error}</p>}

          <label htmlFor="register-name">Full name</label>
          <input
            id="register-name"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Your name"
            autoComplete="name"
            required
          />

          <label htmlFor="register-email">Email address</label>
          <input
            id="register-email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />

          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            placeholder="At least 6 characters"
            minLength={6}
            autoComplete="new-password"
            required
          />

          <button type="submit" disabled={loading} className="auth-submit">
            {loading ? "Creating account..." : "Create account"}
            <ArrowRight size={17} />
          </button>

          <p className="auth-switch">
            Already have an account?{" "}
            <Link to="/login" state={location.state}>
              Sign in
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

export default Register;
