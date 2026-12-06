/**
 * CalgaryDetails — Property description, amenities, house rules, perks
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * No dashes or hyphens in visible text
 */
import { motion } from "framer-motion";
import { CheckCircle, AlertCircle } from "lucide-react";
import { calgaryListing } from "@/lib/calgaryData";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.6 },
  }),
};

export default function CalgaryDetails() {
  return (
    <section
      id="details"
      className="py-16 sm:py-24"
      style={{ background: "oklch(0.98 0.005 80)" }}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10">
        <div className="mb-10 flex items-center gap-4 sm:mb-14">
          <span className="h-px w-16 bg-[#B55432]" />
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#B55432]">A Currie Address</p>
          <span className="h-px flex-1 bg-[#d7cbbd]" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">
          {/* Left: description + perks */}
          <div>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={0}
              variants={fadeUp}
            >
              <p
                className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                The Space
              </p>
              <h2
                className="text-[oklch(0.18_0.008_60)] font-extrabold leading-tight mb-6"
                style={{
                  fontFamily: "'Outfit', sans-serif",
                  fontSize: "clamp(1.8rem, 4vw, 2.8rem)",
                  letterSpacing: "-0.02em",
                }}
              >
                Modern Living in<br />Award Winning Currie
              </h2>
            </motion.div>

            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={1}
              variants={fadeUp}
            >
              {calgaryListing.description.split("\n\n").map((para, i) => (
                <p
                  key={i}
                  className="text-[oklch(0.35_0.008_60)] text-base leading-relaxed mb-4"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  {para}
                </p>
              ))}
            </motion.div>

            {/* Quick stats */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={3}
              variants={fadeUp}
              className="mt-10 grid grid-cols-2 overflow-hidden border border-[#3c3530] bg-[#211D1A] sm:grid-cols-4"
            >
              {[
                { label: "Bedrooms", value: "2" },
                { label: "Bathrooms", value: "1" },
                { label: "Max Guests", value: "3" },
                { label: "Check In", value: "4 PM" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="border-b border-r border-[#3c3530] p-5 text-left last:border-r-0 sm:border-b-0"
                >
                  <p
                    className="mb-1 text-3xl font-extrabold leading-none text-[#F4EFE8]"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {stat.value}
                  </p>
                  <p
                    className="text-[10px] font-semibold uppercase tracking-widest text-[#F4EFE8]/55"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {stat.label}
                  </p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Right: amenities + house rules */}
          <div>
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={0}
              variants={fadeUp}
            >
              <p
                className="mb-2 border-t-2 border-[#B55432] pt-5 text-[10px] font-bold uppercase tracking-[0.25em] text-[#B55432]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                What Is Included
              </p>
              <h3
                className="text-[oklch(0.18_0.008_60)] font-extrabold mb-6"
                style={{
                  fontFamily: "'Outfit', sans-serif",
                  fontSize: "clamp(1.4rem, 3vw, 2rem)",
                  letterSpacing: "-0.02em",
                }}
              >
                Amenities
              </h3>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 mb-10">
              {calgaryListing.amenities.map((item, i) => (
                <motion.div
                  key={item}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  custom={i * 0.5}
                  variants={fadeUp}
                  className="flex items-center gap-2 py-2 border-b border-[oklch(0.88_0.01_70)]"
                >
                  <CheckCircle className="w-3.5 h-3.5 text-[oklch(0.60_0.12_42)] flex-shrink-0" />
                  <span
                    className="text-sm text-[oklch(0.30_0.008_60)]"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {item}
                  </span>
                </motion.div>
              ))}
            </div>

            {/* House rules */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={0}
              variants={fadeUp}
            >
              <p
                className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                House Rules
              </p>
              <h3
                className="text-[oklch(0.18_0.008_60)] font-extrabold mb-4"
                style={{
                  fontFamily: "'Outfit', sans-serif",
                  fontSize: "clamp(1.2rem, 2.5vw, 1.6rem)",
                  letterSpacing: "-0.02em",
                }}
              >
                Good to Know
              </h3>
            </motion.div>

            <div className="space-y-2">
              {calgaryListing.houseRules.map((rule, i) => (
                <motion.div
                  key={rule}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  custom={i * 0.5}
                  variants={fadeUp}
                  className="flex items-center gap-2 py-2 border-b border-[oklch(0.88_0.01_70)]"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-[oklch(0.50_0.01_60)] flex-shrink-0" />
                  <span
                    className="text-sm text-[oklch(0.30_0.008_60)]"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {rule}
                  </span>
                </motion.div>
              ))}
            </div>

            {/* Registration */}
            <div className="mt-6 text-xs text-[oklch(0.55_0.01_60)]" style={{ fontFamily: "'Outfit', sans-serif" }}>
              Registration: {calgaryListing.registration}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
