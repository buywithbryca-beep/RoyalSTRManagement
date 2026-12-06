/**
 * CalgaryFAQ — AEO-optimized FAQ section for Calgary Currie listing
 * Design: Chalk Cream background, selective Burnt Sienna wayfinding (Editorial Modernism)
 * Answers optimized for Answer Engine Optimization (AEO) and Google Featured Snippets
 * No dashes or hyphens in visible text
 */
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";

type FAQItem = {
  q: string;
  a: string;
};

const faqs: FAQItem[] = [
  {
    q: "How long does it take to get to Stampede Park from Currie?",
    a: "Stampede Park is 4.3 km from 370 Dieppe Drive SW via Crowchild Trail and Macleod Trail, bypassing the downtown core traffic and avoiding the congestion that affects guests staying downtown.",
  },
  {
    q: "Where is the best rideshare drop-off for the Calgary Stampede?",
    a: "We recommend the West Plaza at 1410 Stampede Trail SE for BMO Centre access, or the 25 Ave SE gate at 650 25 Ave SE for GMC Stadium and Rodeo access. Pro tip: for late-night departures, walk 2 blocks north of the grounds before requesting your ride to avoid heavy surge pricing and gate gridlock.",
  },
  {
    q: "Is parking included with the rental?",
    a: "Yes. A secure, private underground parking stall is included with every stay. This avoids the $50 or more daily rates found near the Stampede grounds and downtown Calgary. The stall is accessed via a dedicated fob included in your check-in instructions.",
  },
  {
    q: "What is the best transit option to reach Stampede Park?",
    a: "The Red Line CTrain to Victoria Park/Stampede Station is the most reliable traffic-free route during the festival. The nearest CTrain station to the property is 39 Ave Station, approximately 10 minutes by car or a short rideshare. The Red Line runs frequently during Stampede and avoids all road closures.",
  },
  {
    q: "Is the property air conditioned?",
    a: "Yes. The condo has full air conditioning throughout, which is particularly valuable during the Calgary Stampede in July when daytime temperatures regularly reach 28 to 32 degrees Celsius.",
  },
  {
    q: "What is the check-in and check-out time?",
    a: "Check-in is after 4:00 PM and check-out is before 11:00 AM. Self check-in is available via a lockbox, so you can arrive directly from the airport or Stampede grounds without coordinating with a host.",
  },
];

export default function CalgaryFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      id="faq"
      className="py-16 sm:py-24"
      style={{ background: "oklch(0.96 0.008 75)" }}
    >
      <div className="max-w-4xl mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="mb-12 max-w-3xl border-t-2 border-[#B55432] pt-5">
          <p
            className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Guest Questions
          </p>
          <h2
            className="text-[oklch(0.18_0.008_60)] font-extrabold leading-tight"
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "clamp(1.8rem, 4vw, 3rem)",
              letterSpacing: "-0.02em",
            }}
          >
            Useful Before You Arrive
          </h2>
          <p
            className="text-[oklch(0.45_0.01_60)] mt-2 text-sm max-w-xl"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            A few practical details, answered in the calm local-host voice guests need before they arrive.
          </p>
        </div>

        {/* FAQ accordion */}
        <div className="border-t border-[#d7cbbd]">
          {faqs.map((item, i) => {
            const isOpen = openIndex === i;
            return (
              <div
                key={i}
                className="overflow-hidden border-b border-[#d7cbbd]"
                style={{
                  background: isOpen ? "#fffdf9" : "transparent",
                  borderLeft: isOpen ? "3px solid #B55432" : "3px solid transparent",
                  transition: "background-color 0.2s, border-color 0.2s",
                }}
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="w-full flex items-start justify-between gap-4 px-6 py-5 text-left"
                  aria-expanded={isOpen}
                >
                  <span
                    className="font-semibold text-[oklch(0.18_0.008_60)] text-sm sm:text-base leading-snug"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {item.q}
                  </span>
                  <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ duration: 0.22 }}
                    className="flex-shrink-0 mt-0.5"
                  >
                    <ChevronDown
                      className="w-5 h-5"
                      style={{ color: "oklch(0.60 0.12 42)" }}
                    />
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                    >
                      <div className="px-6 pb-5">
                        <div
                          className="w-8 h-0.5 mb-3"
                          style={{ background: "oklch(0.60 0.12 42)" }}
                        />
                        <p
                          className="text-[oklch(0.35_0.008_60)] text-sm leading-relaxed"
                          style={{ fontFamily: "'Lora', Georgia, serif" }}
                        >
                          {item.a}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* CTA below FAQ */}
        <div className="mt-10 pt-8" style={{ borderTop: "1px solid oklch(0.88 0.010 70)" }}>
          <p
            className="text-[oklch(0.45_0.01_60)] text-sm mb-4"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            Have a question not answered here? Reach out directly.
          </p>
          <a
            href="mailto:calgaryexperts.ca@gmail.com?subject=Inquiry%3A%20370%20Dieppe%20Drive%20SW%20Calgary"
            className="inline-flex items-center gap-2 border-b-2 border-[#B55432] pb-1 font-bold text-sm text-[#27221f] transition-colors hover:text-[#B55432] active:scale-[0.97]"
            style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "0.02em" }}
          >
            Contact the Host
          </a>
        </div>
      </div>
    </section>
  );
}
