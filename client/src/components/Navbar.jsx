
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Menu, Wallet, X } from "lucide-react";

const NAV_LINKS = [
  { id: "about", label: "About", href: "#about" },
  { id: "how-it-works", label: "How It Works", href: "#how-it-works" },
  { id: "faq", label: "FAQ", href: "#faq" },
];

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("");

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sections = NAV_LINKS.map((item) =>
      document.getElementById(item.id)
    ).filter(Boolean);

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (visible?.target?.id) {
          setActiveSection(visible.target.id);
        }
      },
      { rootMargin: "-30% 0px -50% 0px", threshold: [0.1, 0.35] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    const onResize = () => {
      if (window.innerWidth >= 768) setMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const closeMenu = () => setMenuOpen(false);

  const scrollToTop = () => {
    closeMenu();
    setActiveSection("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-300 ${
        scrolled || menuOpen
          ? "border-white/45 bg-[rgba(255,255,255,0.48)] shadow-[0_8px_32px_rgba(31,41,35,0.055),inset_0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-[28px] backdrop-saturate-[190%]"
          : "border-white/35 bg-[rgba(255,255,255,0.32)] shadow-[0_2px_20px_rgba(31,41,35,0.025),inset_0_1px_0_rgba(255,255,255,0.65)] backdrop-blur-[24px] backdrop-saturate-[180%]"
      }`}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between px-5 sm:px-8">
        <Link
          to="/"
          onClick={scrollToTop}
          className="group flex items-center gap-2.5 rounded-lg font-[Manrope,sans-serif] text-[21px] font-extrabold tracking-[-1.1px] text-[#343a35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fbfbf8]"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-[#718b79] text-white transition-transform duration-300 group-hover:scale-105">
            <Wallet size={18} />
          </span>
          <span>
            settle<span className="text-[#718b79]">up</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;

            return (
              <a
                key={link.id}
                href={link.href}
                className={`relative py-1 text-[13px] font-medium transition-colors duration-200 after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:bg-[#718b79] after:transition-all after:duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-4 focus-visible:ring-offset-[#fbfbf8] ${
                  isActive
                    ? "text-[#343a35] after:w-full"
                    : "text-[#5b625a] hover:text-[#343a35] after:w-0 hover:after:w-full"
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-6 md:flex">
          <Link
            to="/login"
            className="relative py-1 text-[13px] font-semibold text-[#5a635a] transition-colors hover:text-[#343a35] after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-[#343a35] after:transition-all after:duration-300 hover:after:w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-4 focus-visible:ring-offset-[#fbfbf8]"
          >
            Login
          </Link>

          <Link
            to="/register"
            className="group inline-flex h-9 items-center gap-2 rounded-lg bg-[#343a35] px-4 text-[13px] font-semibold text-[#fbfbf8] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#262b27] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fbfbf8]"
          >
            <span>Get Started</span>
            <ArrowRight
              size={15}
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((current) => !current)}
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          className="grid size-9 place-items-center rounded-lg border border-white/60 bg-white/35 text-[#343a35] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] backdrop-blur-xl transition-colors hover:border-white/80 hover:bg-white/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] md:hidden"
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-white/45 bg-[rgba(255,255,255,0.62)] px-5 pb-6 pt-2 shadow-[0_16px_36px_rgba(52,58,53,0.07),inset_0_1px_0_rgba(255,255,255,0.65)] backdrop-blur-[28px] backdrop-saturate-[190%] md:hidden">
          <nav
            aria-label="Mobile"
            className="mx-auto flex max-w-[1160px] flex-col"
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;

              return (
                <a
                  key={link.id}
                  href={link.href}
                  onClick={closeMenu}
                  className={`border-b border-[#eceee7]/70 py-3.5 text-sm font-medium transition-colors ${
                    isActive ? "text-[#343a35]" : "text-[#6f766e]"
                  }`}
                >
                  {link.label}
                </a>
              );
            })}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/login"
                onClick={closeMenu}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/70 bg-white/50 px-5 text-sm font-semibold text-[#343a35] backdrop-blur-xl transition-colors hover:bg-white/75"
              >
                Login
              </Link>

              <Link
                to="/register"
                onClick={closeMenu}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#343a35] px-5 text-sm font-semibold text-[#fbfbf8] transition-colors hover:bg-[#262b27]"
              >
                <span>Get Started</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

export default Navbar;
