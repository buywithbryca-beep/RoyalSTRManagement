/**
 * OwnerSection — "Owner Click Here" CTA that links to the STR report page
 * Design: Ivory & Deep Teal · gold accent panel
 */
import { motion } from "framer-motion";
import { Link } from "wouter";
import { TrendingUp, Lock, FileText } from "lucide-react";

export default function OwnerSection() {
  return (
    <section id="owner" className="py-16 bg-[oklch(0.97_0.008_85)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="bg-[oklch(0.18_0.01_60)] rounded-xl overflow-hidden"
        >
          <div className="grid lg:grid-cols-2">
            {/* Left: text */}
            <div className="p-8 lg:p-10">
              <div className="flex items-center gap-2 mb-4">
                <Lock className="w-4 h-4 text-[oklch(0.74_0.09_78)]" />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[oklch(0.74_0.09_78)]">
                  Property Owner
                </span>
              </div>
              <h2
                className="text-2xl sm:text-3xl font-extrabold text-white mb-3"
                style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
              >
                Are You the Owner?
              </h2>
              <p className="text-white/60 text-sm leading-relaxed mb-6">
                Access your exclusive FIFA World Cup 2026 Short Term Rental analysis report. See projected revenue, nightly rate strategy, payout breakdown, compliance summary, and the full co-host plan prepared by Bryan Panganiban.
              </p>

              <div className="space-y-2 mb-8">
                {[
                  "Owner payout: $28,000 to $41,000",
                  "Tournament gross: $40,000 to $60,000",
                  "Peak nightly: $2,500 to $4,000",
                  "Full compliance and licensing checklist",
                  "Co-host services breakdown",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2 text-sm text-white/70">
                    <TrendingUp className="w-3.5 h-3.5 text-[oklch(0.74_0.09_78)] shrink-0" />
                    {item}
                  </div>
                ))}
              </div>

              <Link href="/owner-report">
                <button className="inline-flex items-center gap-2 bg-[oklch(0.74_0.09_78)] hover:bg-[oklch(0.82_0.09_78)] text-[oklch(0.18_0.01_60)] font-bold px-6 py-3 rounded transition-all duration-200 text-sm">
                  <FileText className="w-4 h-4" />
                  Owner Click Here — View STR Report
                </button>
              </Link>
            </div>

            {/* Right: stats preview */}
            <div className="bg-[oklch(0.12_0.005_200)] p-8 lg:p-10 flex flex-col justify-center">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/40 mb-6">
                FIFA 2026 Revenue Preview
              </p>
              <div className="space-y-4">
                {[
                  { label: "Owner Payout", value: "$28K to $41K", highlight: true },
                  { label: "Tournament Gross", value: "$40K to $60K", highlight: false },
                  { label: "Peak Nightly Rate", value: "$2,500 to $4,000", highlight: false },
                  { label: "Event Window", value: "Jun 12 to Jul 7", highlight: false },
                ].map((stat) => (
                  <div key={stat.label} className={`flex justify-between items-center py-3 border-b border-white/5 ${stat.highlight ? "border-[oklch(0.74_0.09_78)]/20" : ""}`}>
                    <span className="text-sm text-white/50">{stat.label}</span>
                    <span className={`font-bold text-base ${stat.highlight ? "text-[oklch(0.74_0.09_78)]" : "text-white"}`}
                      style={{ fontFamily: "'Outfit', sans-serif" }}>
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-white/25 mt-4">
                Prepared by Orbitt Property Analyzer · May 29, 2026
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
