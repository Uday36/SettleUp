
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  ArrowUpRight,
  Wallet,
  MoveUpRight,
  Sparkles,
} from "lucide-react";

const PORTFOLIO_URL = "https://portfolio-two-mu-thdvrbhxbc.vercel.app";

const RING_RADIUS = 17;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function Footer() {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;

      const ratio =
        scrollable > 0
          ? Math.min(1, Math.max(0, window.scrollY / scrollable))
          : 0;

      setScrollProgress(ratio);
      rafId = 0;
    };

    const onScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const dashOffset = RING_CIRCUMFERENCE * (1 - scrollProgress);

  const linkClass =
    "group inline-flex w-fit items-center gap-1 text-[13px] text-[#aebbb1] transition-all duration-300 hover:translate-x-1 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a8c2a9] focus-visible:ring-offset-4 focus-visible:ring-offset-[#17251d]";

  return (
    <footer className="relative overflow-hidden bg-[#17251d] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-48 size-[480px] rounded-full bg-[#718b79]/10 blur-[110px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-64 -left-40 size-[420px] rounded-full bg-[#718b79]/10 blur-[110px]"
      />

      <div className="relative mx-auto max-w-[1160px] px-5 sm:px-8">
        {/* Top section */}
        <div className="grid gap-10 border-b border-white/10 py-14 md:grid-cols-[1fr_0.85fr] md:items-center md:gap-16 md:py-16">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5">
              <span className="size-1.5 rounded-full bg-[#9db79f] shadow-[0_0_10px_rgba(157,183,159,0.7)]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#c1cec2]">
                Simple expense sharing
              </span>
            </div>

            <h2 className="max-w-[530px] font-[Manrope,sans-serif] text-[38px] font-semibold leading-[1.12] tracking-[-1.8px] text-[#f6f7f2] sm:text-[50px]">
              Good times.
              <br />
              <span className="text-[#9bb39d]">Clear balances.</span>
            </h2>

            <p className="mt-4 max-w-[390px] text-[13px] leading-7 text-[#a8b5aa]">
              Share expenses, keep everyone on the same page, and spend less
              time figuring out who owes what.
            </p>
          </div>

          {/* Portfolio highlight */}
          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-white/[0.045] p-5 transition-all duration-500 hover:-translate-y-1 hover:border-[#9bb39d]/40 hover:bg-white/[0.075] sm:p-6"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-[#91ad95]/10 blur-[55px] transition-all duration-500 group-hover:bg-[#91ad95]/20"
            />

            <div className="relative flex items-start justify-between gap-4">
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a9bba9]">
                <Sparkles size={13} />
                A little more about me
              </div>

              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-[#cbd8cc] transition-all duration-300 group-hover:rotate-45 group-hover:border-[#9bb39d]/50 group-hover:bg-[#9bb39d] group-hover:text-[#17251d]">
                <ArrowUpRight size={17} />
              </span>
            </div>

            <div className="relative mt-8">
              <p className="text-[11px] text-[#93a397]">
                Designed & developed by
              </p>

              <h3 className="mt-1 font-[Manrope,sans-serif] text-[26px] font-semibold tracking-[-1px] text-white sm:text-[30px]">
                Uday Sahu<span className="text-[#9bb39d]">.</span>
              </h3>

              <p className="mt-2 max-w-[320px] text-[12px] leading-6 text-[#a8b5aa]">
                Explore my work, projects and the things I'm building.
              </p>
            </div>

            <div className="relative mt-6 flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-[11px] font-semibold tracking-wide text-[#d5e0d5] transition-colors group-hover:text-[#b9d0bb]">
                Explore my portfolio
              </span>

              <span className="flex items-center gap-1 text-[10px] text-[#8fa895]">
                Visit website
                <MoveUpRight
                  size={13}
                  className="transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                />
              </span>
            </div>
          </a>
        </div>

        {/* Navigation section */}
        <div className="grid grid-cols-2 gap-10 border-b border-white/10 py-11 sm:grid-cols-3 sm:gap-12 sm:py-12">
          <div className="col-span-2 sm:col-span-1">
            <Link
              to="/"
              onClick={scrollToTop}
              className="group inline-flex items-center gap-2.5 rounded-lg font-[Manrope,sans-serif] text-[23px] font-extrabold tracking-[-1.2px] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a8c2a9] focus-visible:ring-offset-4 focus-visible:ring-offset-[#17251d]"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-[#718b79] text-white shadow-[0_4px_14px_rgba(113,139,121,0.2)] transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-105">
                <Wallet size={18} />
              </span>

              <span>
                settle<span className="text-[#9bb39d]">up</span>
              </span>
            </Link>

            <p className="mt-4 max-w-[240px] text-[12px] leading-6 text-[#9ba99e]">
              Less awkward money conversations. More time for what matters.
            </p>
          </div>

          <div className="flex flex-col items-start gap-4">
            <h3 className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8fa895]">
              Explore
            </h3>

            <a href="#about" className={linkClass}>
              About
            </a>
            <a href="#how-it-works" className={linkClass}>
              How It Works
            </a>
            <a href="#faq" className={linkClass}>
              FAQs
            </a>
          </div>

          <div className="flex flex-col items-start gap-4">
            <h3 className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8fa895]">
              Account
            </h3>

            <Link to="/login" className={linkClass}>
              Login
            </Link>
            <Link to="/register" className={linkClass}>
              Create Account
            </Link>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-5 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <span className="text-[11px] text-[#849388]">
              © {new Date().getFullYear()} SettleUp. All rights reserved.
            </span>

            <span className="hidden text-white/20 sm:inline">/</span>

            <span className="text-[11px] font-medium text-[#d0d9d1]">
              Crafted by Uday Sahu
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <a
              href={PORTFOLIO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3.5 text-[11px] font-medium text-[#d5dfd6] transition-all duration-300 hover:border-[#9bb39d]/50 hover:bg-[#9bb39d] hover:text-[#17251d]"
            >
              My portfolio
              <ArrowUpRight
                size={13}
                className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>

            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              title="Back to top"
              className="group relative grid size-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/[0.055] text-[#e3ebe3] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-[#9bb39d]/60 hover:bg-[#9bb39d] hover:text-[#17251d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a8c2a9] focus-visible:ring-offset-2 focus-visible:ring-offset-[#17251d]"
            >
              <svg
                viewBox="0 0 40 40"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 size-full -rotate-90"
              >
                <circle
                  cx="20"
                  cy="20"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.15)"
                  strokeWidth="1.5"
                />

                <circle
                  cx="20"
                  cy="20"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#a8c2a9"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-150"
                />
              </svg>

              <ArrowUp
                size={15}
                className="relative z-10 transition-transform duration-300 group-hover:-translate-y-1"
              />
            </button>
          </div>
        </div>
      </div>

      <div className="h-[2px] w-full bg-gradient-to-r from-[#344d3a] via-[#9bb39d] to-[#344d3a]" />
    </footer>
  );
}

export default Footer;
