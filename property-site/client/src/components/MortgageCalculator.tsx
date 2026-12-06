/**
 * MortgageCalculator — Canadian mortgage estimator
 * Design: Ivory & Deep Teal · clean form with live output
 */
import { motion } from "framer-motion";
import { useState, useMemo } from "react";
import { Calculator } from "lucide-react";

function calcMonthlyPayment(principal: number, annualRate: number, years: number): number {
  const r = annualRate / 100 / 12;
  const n = years * 12;
  if (r === 0) return principal / n;
  return (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

export default function MortgageCalculator() {
  const [price, setPrice] = useState(2800000);
  const [down, setDown] = useState(560000);
  const [rate, setRate] = useState(5.5);
  const [years, setYears] = useState(25);

  const principal = price - down;
  const downPct = price > 0 ? ((down / price) * 100).toFixed(1) : "0";
  const monthly = useMemo(() => calcMonthlyPayment(principal, rate, years), [principal, rate, years]);
  const totalPaid = monthly * years * 12;
  const totalInterest = totalPaid - principal;

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-10"
        >
          <div className="w-12 h-0.5 bg-[oklch(0.74_0.09_78)] mb-4" />
          <h2
            className="text-3xl sm:text-4xl font-extrabold text-[oklch(0.18_0.01_60)] mb-2"
            style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
          >
            Mortgage Calculator
          </h2>
          <p className="text-[oklch(0.52_0.015_60)] text-sm">
            Estimate your monthly payments. Consult a mortgage professional for accurate figures.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-10 items-start">
          {/* Inputs */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="space-y-5"
          >
            {/* Purchase Price */}
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)]">
                  Purchase Price
                </label>
                <span className="text-sm font-bold text-[oklch(0.32_0.07_200)]">{fmt(price)}</span>
              </div>
              <input
                type="range"
                min={500000}
                max={6000000}
                step={50000}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full accent-[oklch(0.32_0.07_200)]"
              />
              <div className="flex justify-between text-[10px] text-[oklch(0.52_0.015_60)] mt-0.5">
                <span>$500K</span><span>$6M</span>
              </div>
            </div>

            {/* Down Payment */}
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)]">
                  Down Payment
                </label>
                <span className="text-sm font-bold text-[oklch(0.32_0.07_200)]">{fmt(down)} ({downPct}%)</span>
              </div>
              <input
                type="range"
                min={Math.round(price * 0.05)}
                max={Math.round(price * 0.5)}
                step={10000}
                value={Math.min(down, Math.round(price * 0.5))}
                onChange={(e) => setDown(Number(e.target.value))}
                className="w-full accent-[oklch(0.32_0.07_200)]"
              />
              <div className="flex justify-between text-[10px] text-[oklch(0.52_0.015_60)] mt-0.5">
                <span>5%</span><span>50%</span>
              </div>
            </div>

            {/* Interest Rate */}
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)]">
                  Interest Rate
                </label>
                <span className="text-sm font-bold text-[oklch(0.32_0.07_200)]">{rate.toFixed(2)}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={10}
                step={0.05}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-[oklch(0.32_0.07_200)]"
              />
              <div className="flex justify-between text-[10px] text-[oklch(0.52_0.015_60)] mt-0.5">
                <span>2%</span><span>10%</span>
              </div>
            </div>

            {/* Amortization */}
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)]">
                  Amortization
                </label>
                <span className="text-sm font-bold text-[oklch(0.32_0.07_200)]">{years} years</span>
              </div>
              <input
                type="range"
                min={5}
                max={30}
                step={5}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full accent-[oklch(0.32_0.07_200)]"
              />
              <div className="flex justify-between text-[10px] text-[oklch(0.52_0.015_60)] mt-0.5">
                <span>5 yr</span><span>30 yr</span>
              </div>
            </div>
          </motion.div>

          {/* Results */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            {/* Monthly payment hero */}
            <div className="bg-[oklch(0.32_0.07_200)] rounded-lg p-6 mb-4 text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Calculator className="w-5 h-5 text-white/60" />
                <span className="text-xs font-bold uppercase tracking-wider text-white/60">Estimated Monthly Payment</span>
              </div>
              <p
                className="text-4xl font-extrabold text-white"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {fmt(monthly)}
              </p>
              <p className="text-white/50 text-xs mt-1">per month · {years} year amortization</p>
            </div>

            {/* Breakdown */}
            <div className="bg-[oklch(0.97_0.008_85)] rounded-lg border border-[oklch(0.88_0.01_80)] p-5 space-y-3">
              {[
                { label: "Purchase Price", value: fmt(price) },
                { label: "Down Payment", value: `${fmt(down)} (${downPct}%)` },
                { label: "Mortgage Principal", value: fmt(principal) },
                { label: "Interest Rate", value: `${rate.toFixed(2)}% / year` },
                { label: "Total Interest Paid", value: fmt(totalInterest) },
                { label: "Total Cost of Mortgage", value: fmt(totalPaid) },
              ].map((row) => (
                <div key={row.label} className="flex justify-between items-center text-sm border-b border-[oklch(0.88_0.01_80)] pb-2 last:border-0 last:pb-0">
                  <span className="text-[oklch(0.52_0.015_60)]">{row.label}</span>
                  <span className="font-semibold text-[oklch(0.18_0.01_60)]">{row.value}</span>
                </div>
              ))}
            </div>

            <p className="text-[10px] text-[oklch(0.52_0.015_60)] mt-3 leading-relaxed">
              This calculator is for illustrative purposes only and does not account for CMHC insurance, property taxes, strata fees, or other costs. Consult a licensed mortgage professional before making any financial decisions.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
