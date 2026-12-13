import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, Plus } from "lucide-react";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import HeroParticleVisual from "../components/HeroParticleVisual";
import { MagneticButton } from "../components/HeroButtons";
import ShowcaseGrid from "../components/ShowcaseGrid";
import Reveal from "../components/Reveal";

const FAQS = [
  {
    question: "How does SettleUp split shared expenses?",
    answer:
      "Every expense can be split equally across selected participants, assigned using exact rupee amounts, or divided by percentages adding up to 100%. All splits are calculated in paise so totals always reconcile cleanly.",
  },
  {
    question: "How are group balances calculated?",
    answer:
      "SettleUp automatically totals what each member paid, subtracts their share across all expenses, and factors in confirmed settlements to show exactly who pays whom or who receives money.",
  },
  {
    question: "How do payment requests and confirmations work?",
    answer:
      "From the suggested payments list, the member who needs to pay can record a payment request. The request stays pending until the receiving member confirms it or the sender cancels it.",
  },
  {
    question: "Who can edit or delete expenses and groups?",
    answer:
      "Expenses can be updated or deleted by the member who added them or by the group creator. Only the group creator can rename the group, delete it, or add and remove members.",
  },
  {
    question: "Can I remove a member or delete a group later?",
    answer:
      "Members without expense history in the group can be removed by the group creator. Once a group's expenses are deleted, the creator can delete the group.",
  },
];

function Landing() {
  const [heroReady, setHeroReady] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setHeroReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <div id="top" className="min-h-screen overflow-x-clip bg-[#fbfbf8] text-[#343a35]">
      <Navbar />

      <main>
        {/* Hero */}
        <section className="relative mx-auto grid min-h-[calc(100vh-76px)] w-full max-w-[1160px] items-center gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[1.12fr_0.88fr] lg:gap-16 lg:py-16 xl:gap-24">
          <div className="relative z-10 max-w-[560px] lg:-mt-12">
            <h1
              className={`font-[Manrope,sans-serif] text-[clamp(2.25rem,4.5vw,3.9rem)] font-bold leading-[1.06] tracking-[-0.038em] text-[#343a35] transition-all duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                heroReady ? "translate-y-0 opacity-100" : "translate-y-[18px] opacity-0"
              }`}
            >
              <span className="block">Shared expenses.</span>
              <span className="block text-[#718b79]">Clear balances.</span>
              <span className="block">
                Better moments<span className="text-[#9c4a47]">.</span>
              </span>
            </h1>

            <p
              className={`mt-6 max-w-[475px] text-[15px] leading-[1.75] text-[#6d746c] transition-all delay-[80ms] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:text-base ${
                heroReady ? "translate-y-0 opacity-100" : "translate-y-[18px] opacity-0"
              }`}
            >
              Track group expenses, split bills fairly, and know exactly who
              pays whom. Spend time together, not calculating who pays what.
            </p>

            <div
              className={`mt-9 flex flex-wrap items-center gap-4 transition-all delay-[160ms] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:gap-5 ${
                heroReady ? "translate-y-0 opacity-100" : "translate-y-[18px] opacity-0"
              }`}
            >
              <MagneticButton
                to="/register"
                className="group inline-flex h-[48px] items-center gap-3.5 rounded-[6px] bg-[#343a35] pl-5 pr-2.5 text-sm font-semibold text-[#fbfbf8] transition-colors duration-300 hover:bg-[#718b79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fbfbf8]"
              >
                <span>Get Started</span>
                <span className="inline-flex size-7 items-center justify-center rounded-[4px] bg-[#fbfbf8] text-[#718b79] transition-transform duration-300 group-hover:translate-x-0.5">
                  <ArrowRight size={15} />
                </span>
              </MagneticButton>

              <MagneticButton
                href="#how-it-works"
                className="group inline-flex h-[48px] items-center gap-2 rounded-[6px] border border-[#343a35]/20 px-5 text-sm font-semibold text-[#343a35] transition-colors duration-200 hover:border-[#343a35] hover:bg-[#343a35]/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fbfbf8]"
              >
                <span>Explore how it works</span>
                <ArrowDown
                  size={15}
                  className="text-[#718b79] transition-transform duration-200 group-hover:translate-y-0.5"
                />
              </MagneticButton>
            </div>
          </div>

          <div
            className={`relative flex items-center justify-center transition-all delay-[240ms] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:mt-14 lg:justify-self-end ${
              heroReady ? "translate-y-0 opacity-100" : "translate-y-[18px] opacity-0"
            }`}
          >
            <HeroParticleVisual />
          </div>
        </section>

        {/* About */}
        <section
          id="about"
          className="scroll-mt-20 border-t border-[#e7e8e2] bg-[#f5f5f0]/80 px-5 py-16 text-center sm:px-8 sm:py-20"
        >
          <Reveal className="mx-auto max-w-[680px]">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#5e665d]">
              About SettleUp
            </span>

            <h2 className="mt-4 font-[Manrope,sans-serif] text-3xl font-bold leading-tight tracking-[-0.03em] text-[#343a35] sm:text-[40px]">
              One shared place for{" "}
              <span className="text-[#718b79]">every group expense.</span>
            </h2>

            <p className="mx-auto mt-4 max-w-[540px] text-[15px] leading-relaxed text-[#5c635b]">
              SettleUp helps friends, flatmates, and travel groups log shared
              bills, split costs fairly, and see clear settlement steps without
              spreadsheets or guesswork.
            </p>
          </Reveal>
        </section>

        {/* Visual Product Showcase & How It Works */}
        <ShowcaseGrid />

        {/* FAQ */}
        <section
          id="faq"
          className="scroll-mt-20 border-b border-[#e7e8e2] bg-[#fbfbf8] px-5 py-20 sm:px-8 sm:py-28"
        >
          <div className="mx-auto max-w-[1160px]">
            <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
              <h2 className="font-[Manrope,sans-serif] text-[clamp(2rem,4.3vw,3.35rem)] font-medium uppercase leading-[1.04] tracking-[-0.03em]">
                <span className="block text-[#2b312c]">Got a question?</span>
                <span className="block text-[#9ba298]">
                  We&apos;ve got an answer
                </span>
              </h2>

              <p className="max-w-[280px] text-xs leading-relaxed text-[#5a6159] md:pt-1 md:text-right">
                Everything you need to know about sharing expenses, splitting
                bills, and settling up clearly with SettleUp.
              </p>
            </Reveal>

            <div className="mx-auto mt-14 max-w-[920px] sm:mt-20">
              {FAQS.map((item, index) => {
                const isOpen = openFaq === index;
                return (
                  <div
                    key={item.question}
                    className="border-b border-[#d9dcd3]"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenFaq((current) => (current === index ? -1 : index))
                      }
                      className="group flex w-full items-center justify-between gap-6 py-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-4 focus-visible:ring-offset-[#fbfbf8]"
                    >
                      <span className="font-[Manrope,sans-serif] text-sm font-medium uppercase tracking-[0.02em] text-[#2b312c] transition-colors group-hover:text-[#5d7665] sm:text-[15px]">
                        {item.question}
                      </span>
                      <Plus
                        size={18}
                        strokeWidth={1.75}
                        className={`shrink-0 transition-all duration-200 ${
                          isOpen
                            ? "rotate-45 text-[#2b312c]"
                            : "text-[#9c4a47] group-hover:scale-110"
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <p className="max-w-[540px] pb-6 text-sm leading-relaxed text-[#5a6159]">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Concise Closing CTA */}
        <section className="px-5 py-20 text-center sm:px-8 sm:py-24">
          <Reveal className="mx-auto max-w-[600px]">
            <h2 className="font-[Manrope,sans-serif] text-3xl font-bold leading-tight tracking-[-0.03em] text-[#343a35] sm:text-[40px]">
              Less sorting money.{" "}
              <span className="text-[#718b79]">More living</span>
              <span className="text-[#9c4a47]">.</span>
            </h2>

            <p className="mx-auto mt-4 max-w-[440px] text-sm leading-relaxed text-[#6d746c]">
              Create a group, add shared expenses, and settle balances clearly
              in one shared place.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/register"
                className="group inline-flex h-11 items-center gap-2.5 rounded-[6px] bg-[#343a35] px-5 text-sm font-semibold text-[#fbfbf8] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#718b79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fbfbf8]"
              >
                <span>Create free account</span>
                <ArrowRight
                  size={15}
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>

              <Link
                to="/login"
                className="inline-flex h-11 items-center rounded-[6px] border border-[#343a35]/20 px-5 text-sm font-semibold text-[#343a35] transition-colors hover:border-[#343a35] hover:bg-[#343a35]/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#718b79] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fbfbf8]"
              >
                Login
              </Link>
            </div>
          </Reveal>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default Landing;
