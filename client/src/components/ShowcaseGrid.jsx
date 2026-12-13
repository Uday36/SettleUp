import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Search, Utensils, Car, ShoppingBag, Ship } from "lucide-react";
import Reveal from "./Reveal";

// Subtle geometric facet overlay matching the editorial tile texture
const FACET_PATTERN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill-opacity='0.055'%3E%3Cpolygon fill='%23ffffff' points='0,0 60,0 30,52'/%3E%3Cpolygon fill='%23000000' points='60,0 120,0 90,52'/%3E%3Cpolygon fill='%23000000' points='30,52 90,52 60,0'/%3E%3Cpolygon fill='%23ffffff' points='0,0 30,52 0,104'/%3E%3Cpolygon fill='%23ffffff' points='120,0 120,104 90,52'/%3E%3Cpolygon fill='%23ffffff' points='30,52 60,120 0,104'/%3E%3Cpolygon fill='%23000000' points='30,52 90,52 60,120'/%3E%3Cpolygon fill='%23ffffff' points='90,52 120,104 60,120'/%3E%3C/g%3E%3C/svg%3E")`;

const SPLIT_MODES = {
  equal: {
    label: "Equal",
    note: "Split equally · ₹400 / person",
    rows: [
      { name: "Aarav", share: "₹400.00" },
      { name: "Meera", share: "₹400.00" },
      { name: "Rohan", share: "₹400.00" },
    ],
  },
  exact: {
    label: "Exact",
    note: "Exact amounts · ₹1,200 total",
    rows: [
      { name: "Aarav", share: "₹550.00" },
      { name: "Meera", share: "₹400.00" },
      { name: "Rohan", share: "₹250.00" },
    ],
  },
  percentage: {
    label: "%",
    note: "By percentage · 100% total",
    rows: [
      { name: "Aarav", share: "50% (₹600)" },
      { name: "Meera", share: "30% (₹360)" },
      { name: "Rohan", share: "20% (₹240)" },
    ],
  },
};

const WORKFLOW_STEPS = [
  "01 Create group",
  "02 Add members",
  "03 Add expense",
  "04 Choose split",
  "05 Track balances",
  "06 Settle up",
];

function PhoneFrame({ children }) {
  return (
    <div className="mx-auto mt-8 h-[335px] w-[278px] overflow-hidden rounded-t-[34px] border-[7px] border-b-0 border-[#1e221f] bg-[#fbfbf8] text-[#343a35] shadow-[0_24px_55px_rgba(18,22,19,0.34)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 sm:w-[304px]">
      <div className="flex items-center justify-between px-5 pb-2 pt-3 text-[10px] font-semibold text-[#555c55]">
        <span>9:41</span>
        <span className="h-3.5 w-16 rounded-full bg-[#1e221f]" />
        <span>LTE</span>
      </div>
      {children}
    </div>
  );
}

function ShowcaseGrid() {
  const [splitMode, setSplitMode] = useState("equal");
  const currentSplit = SPLIT_MODES[splitMode];

  return (
    <>
      {/* Visual 2x2 Feature Showcase */}
      <section aria-label="SettleUp highlights">
        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Tile 1: Track balances */}
          <article
            style={{ backgroundImage: FACET_PATTERN }}
            className="group flex flex-col justify-between overflow-hidden bg-[#2f3530] px-6 pt-12 text-center text-white sm:pt-14"
          >
            <Reveal className="min-h-[88px]">
              <h2 className="font-[Manrope,sans-serif] text-2xl font-bold tracking-[-0.025em] sm:text-[28px]">
                Track balances
              </h2>
              <p className="mx-auto mt-2 max-w-[310px] text-sm leading-relaxed text-white/80">
                Keep track of shared expenses, balances, and who pays whom.
              </p>
            </Reveal>

            <PhoneFrame>
              <div className="px-4 pb-5 pt-2 text-left">
                <div className="flex items-center justify-between text-xs font-semibold text-[#475048]">
                  <Search size={14} className="text-[#788077]" />
                  <span>Overview</span>
                  <span className="text-[11px] text-[#718b79]">Groups</span>
                </div>

                <div className="mt-3 rounded-xl border border-[#e5e8e0] bg-[#edf2eb] p-3.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#627465]">
                    My overall balance
                  </span>
                  <p className="mt-0.5 font-[Manrope,sans-serif] text-base font-bold text-[#4a6a54]">
                    You Receive ₹1,450
                  </p>
                  <p className="mt-1 text-[10px] text-[#6d7a6f]">
                    Paid ₹4,200 · Share ₹2,750
                  </p>
                </div>

                <div className="mt-3 divide-y divide-[#eef0ea]">
                  {[
                    { init: "A", name: "Aarav", bg: "bg-[#dce7dd] text-[#3a5440]", note: "receives", amt: "₹900", color: "text-[#15803d]" },
                    { init: "R", name: "Rohan", bg: "bg-[#f2e2e1] text-[#991b1b]", note: "pays you", amt: "₹550", color: "text-[#b91c1c]" },
                    { init: "M", name: "Meera", bg: "bg-[#e7e9e4] text-[#4e554e]", note: "settled up", amt: "₹0", color: "text-[#5a6159]" },
                    { init: "K", name: "Kabir", bg: "bg-[#e4ebf0] text-[#455c6b]", note: "pays group", amt: "₹350", color: "text-[#b91c1c]" },
                  ].map((item) => (
                    <div key={item.name} className="flex items-center justify-between py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className={`grid size-7 place-items-center rounded-full text-[11px] font-bold ${item.bg}`}>
                          {item.init}
                        </span>
                        <span className="text-xs font-semibold text-[#343a35]">
                          {item.name}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className={`block text-[9px] ${item.color}`}>{item.note}</span>
                        <span className={`text-xs font-bold ${item.color}`}>{item.amt}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </PhoneFrame>
          </article>

          {/* Tile 2: Organize expenses */}
          <article
            style={{ backgroundImage: FACET_PATTERN }}
            className="group flex flex-col justify-between overflow-hidden bg-[#6d8775] px-6 pt-12 text-center text-white sm:pt-14"
          >
            <Reveal delay={80} className="min-h-[88px]">
              <h2 className="font-[Manrope,sans-serif] text-2xl font-bold tracking-[-0.025em] sm:text-[28px]">
                Organize expenses
              </h2>
              <p className="mx-auto mt-2 max-w-[320px] text-sm leading-relaxed text-white/85">
                Split expenses with any group: trips, flatmates, or dinners.
              </p>
            </Reveal>

            <PhoneFrame>
              <div className="text-left">
                <div className="bg-[#516858] px-4 pb-4 pt-3 text-white">
                  <span className="text-[10px] uppercase tracking-wider text-white/70">
                    4 members
                  </span>
                  <h3 className="mt-0.5 font-[Manrope,sans-serif] text-base font-bold">
                    Goa Weekend
                  </h3>
                  <p className="text-[11px] text-white/85">
                    Aarav pays you ₹900
                  </p>
                </div>

                <div className="flex gap-1.5 border-b border-[#eceee8] bg-white px-4 py-2.5 text-[10px] font-semibold">
                  <span className="rounded-md bg-[#9c4a47] px-2.5 py-1 text-white">
                    Settle up
                  </span>
                  <span className="rounded-md border border-[#e3e5de] px-2.5 py-1 text-[#5f665f]">
                    Balances
                  </span>
                  <span className="rounded-md border border-[#e3e5de] px-2.5 py-1 text-[#5f665f]">
                    Totals
                  </span>
                </div>

                <div className="divide-y divide-[#eef0ea] px-4 pb-4">
                  {[
                    { icon: Utensils, title: "Beach Shack", sub: "Aarav paid ₹2,400", side: "You Pay", val: "₹600", color: "text-[#b91c1c]" },
                    { icon: Car, title: "Scooter Rental", sub: "You paid ₹1,200", side: "You Receive", val: "₹900", color: "text-[#15803d]" },
                    { icon: Ship, title: "Ferry Tickets", sub: "You paid ₹800", side: "You Receive", val: "₹600", color: "text-[#15803d]" },
                    { icon: ShoppingBag, title: "Groceries", sub: "Meera paid ₹1,600", side: "You Pay", val: "₹400", color: "text-[#b91c1c]" },
                  ].map((exp) => {
                    const Icon = exp.icon;
                    return (
                      <div key={exp.title} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="grid size-7 place-items-center rounded-lg bg-[#eff2ec] text-[#5c7563]">
                            <Icon size={13} />
                          </span>
                          <div>
                            <p className="text-xs font-semibold text-[#343a35]">{exp.title}</p>
                            <p className="text-[9px] text-[#858a84]">{exp.sub}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className={`block text-[9px] ${exp.color}`}>{exp.side}</span>
                          <span className={`text-[11px] font-bold ${exp.color}`}>{exp.val}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </PhoneFrame>
          </article>

          {/* Tile 3: Add & split easily (interactive split toggle) */}
          <article
            style={{ backgroundImage: FACET_PATTERN }}
            className="group flex flex-col justify-between overflow-hidden bg-[#9c4a47] px-6 pt-12 text-center text-white sm:pt-14"
          >
            <Reveal className="min-h-[88px]">
              <h2 className="font-[Manrope,sans-serif] text-2xl font-bold tracking-[-0.025em] sm:text-[28px]">
                Add &amp; split easily
              </h2>
              <p className="mx-auto mt-2 max-w-[320px] text-sm leading-relaxed text-white/85">
                Split any bill equally, by exact rupee amounts, or by percentage.
              </p>
            </Reveal>

            <PhoneFrame>
              <div className="text-left">
                <div className="flex items-center justify-between bg-[#718b79] px-4 py-2.5 text-[11px] font-semibold text-white">
                  <span className="text-white/80">Cancel</span>
                  <span>Add expense</span>
                  <span>Save</span>
                </div>

                <div className="px-4 pb-5 pt-3.5">
                  <div className="border-b border-[#e8eae3] pb-3">
                    <span className="text-[10px] text-[#858a84]">Expense</span>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="font-[Manrope,sans-serif] text-sm font-bold text-[#343a35]">
                        Dinner
                      </span>
                      <span className="font-[Manrope,sans-serif] text-lg font-bold text-[#343a35]">
                        ₹ 1,200
                      </span>
                    </div>
                  </div>

                  {/* Interactive split switcher inside preview */}
                  <div className="mt-3 flex gap-1.5" role="tablist" aria-label="Preview split methods">
                    {Object.entries(SPLIT_MODES).map(([key, item]) => {
                      const active = splitMode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSplitMode(key)}
                          className={`flex-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                            active
                              ? "bg-[#343a35] text-white"
                              : "border border-[#e3e5de] bg-white text-[#666d65] hover:text-[#343a35]"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-2.5 text-center text-[10px] font-medium text-[#718b79]">
                    {currentSplit.note}
                  </p>

                  <div className="mt-3 space-y-1.5 rounded-xl bg-[#f4f5f0] p-2.5">
                    {currentSplit.rows.map((row) => (
                      <div key={row.name} className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#4e564f]">{row.name}</span>
                        <span className="font-bold text-[#343a35]">{row.share}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </PhoneFrame>
          </article>

          {/* Tile 4: Pay friends back */}
          <article
            style={{ backgroundImage: FACET_PATTERN }}
            className="group flex flex-col justify-between overflow-hidden bg-[#2f3530] px-6 pt-12 text-center text-white sm:pt-14"
          >
            <Reveal delay={80} className="min-h-[88px]">
              <h2 className="font-[Manrope,sans-serif] text-2xl font-bold tracking-[-0.025em] sm:text-[28px]">
                Pay friends back
              </h2>
              <p className="mx-auto mt-2 max-w-[310px] text-sm leading-relaxed text-white/80">
                Record suggested payments and confirm once settled.
              </p>
            </Reveal>

            <PhoneFrame>
              <div className="text-left">
                <div className="flex items-center justify-between bg-[#6d8775] px-4 py-2.5 text-[11px] font-semibold text-white">
                  <span className="text-white/80">Back</span>
                  <span>Settle up</span>
                  <span>History</span>
                </div>

                <div className="px-4 pb-5 pt-6 text-center">
                  <div className="flex items-center justify-center gap-3">
                    <span className="grid size-11 place-items-center rounded-full bg-[#f2e2e1] text-sm font-bold text-[#9c4a47]">
                      R
                    </span>
                    <ArrowRight size={16} className="text-[#858a84]" />
                    <span className="grid size-11 place-items-center rounded-full bg-[#dce7dd] text-sm font-bold text-[#4c6753]">
                      A
                    </span>
                  </div>

                  <p className="mt-3 text-xs font-medium text-[#626862]">
                    Rohan paid Aarav
                  </p>
                  <p className="mt-1 font-[Manrope,sans-serif] text-2xl font-bold text-[#343a35]">
                    ₹ 550.00
                  </p>

                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#edf2eb] px-3 py-1 text-[10px] font-semibold text-[#547b60]">
                    <Check size={12} />
                    <span>Confirmed settlement</span>
                  </div>

                  <div className="mt-5 flex items-center justify-between rounded-xl border border-[#e7e9e2] bg-white px-3 py-2.5 text-[10px] text-[#6d746c]">
                    <span>Goa Weekend</span>
                    <span className="font-semibold text-[#343a35]">All settled</span>
                  </div>
                </div>
              </div>
            </PhoneFrame>
          </article>
        </div>
      </section>

      {/* Wide Workflow Showcase Banner */}
      <section
        id="how-it-works"
        style={{ backgroundImage: FACET_PATTERN }}
        className="scroll-mt-20 overflow-hidden bg-[#4d6354] px-5 pt-14 text-white sm:px-8 sm:pt-16"
      >
        <div className="mx-auto grid max-w-[1060px] items-center gap-12 md:grid-cols-[1.05fr_0.95fr]">
          <Reveal className="pb-12 text-center md:pb-16 md:text-left">
            <h2 className="font-[Manrope,sans-serif] text-2xl font-bold leading-tight tracking-[-0.025em] sm:text-[34px]">
              Six steps from first bill to settled
            </h2>
            <p className="mx-auto mt-3 max-w-[420px] text-sm leading-relaxed text-white/85 md:mx-0">
              A direct flow built for groups—add expenses once and let SettleUp
              handle every calculation.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5 text-left sm:grid-cols-3">
              {WORKFLOW_STEPS.map((label) => (
                <span
                  key={label}
                  className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white/95"
                >
                  {label}
                </span>
              ))}
            </div>

            <div className="mt-7 flex justify-center md:justify-start">
              <Link
                to="/register"
                className="group inline-flex h-11 items-center gap-2.5 rounded-[6px] border border-white/35 bg-white/10 px-6 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:text-[#343a35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#4d6354]"
              >
                <span>Get Started</span>
                <ArrowRight
                  size={15}
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </Reveal>

          <div className="group flex justify-center self-end">
            <PhoneFrame>
              <div className="text-left">
                <div className="flex items-center justify-between bg-[#718b79] px-4 py-2.5 text-[11px] font-semibold text-white">
                  <span className="text-white/80">Group</span>
                  <span>Expense details</span>
                  <span>Edit</span>
                </div>

                <div className="px-4 pb-5 pt-4">
                  <div className="flex items-start justify-between border-b border-[#eceee8] pb-3">
                    <div>
                      <p className="font-[Manrope,sans-serif] text-sm font-bold text-[#343a35]">
                        Weekend Dinner
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#858a84]">
                        Goa Weekend · Equal split
                      </p>
                    </div>
                    <span className="font-[Manrope,sans-serif] text-base font-bold text-[#343a35]">
                      ₹2,400
                    </span>
                  </div>

                  <p className="mt-3 text-[11px] font-semibold text-[#555c55]">
                    Aarav paid ₹2,400.00
                  </p>

                  <div className="mt-2.5 space-y-2 text-[11px]">
                    <div className="flex justify-between text-[#626862]">
                      <span>Aarav share</span>
                      <span className="font-semibold text-[#343a35]">₹800.00</span>
                    </div>
                    <div className="flex justify-between text-[#626862]">
                      <span>Meera pays</span>
                      <span className="font-semibold text-[#9c4a47]">₹800.00</span>
                    </div>
                    <div className="flex justify-between text-[#626862]">
                      <span>You Pay</span>
                      <span className="font-semibold text-[#9c4a47]">₹800.00</span>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl bg-[#f4f5f0] p-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#788077]">
                      Group spending share
                    </span>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="w-10 text-[#626862]">Paid</span>
                        <div className="h-2 flex-1 rounded-full bg-[#e3e6dd]">
                          <div className="h-2 w-4/5 rounded-full bg-[#718b79]" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="w-10 text-[#626862]">Share</span>
                        <div className="h-2 flex-1 rounded-full bg-[#e3e6dd]">
                          <div className="h-2 w-2/5 rounded-full bg-[#9c4a47]" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </PhoneFrame>
          </div>
        </div>
      </section>
    </>
  );
}

export default ShowcaseGrid;
