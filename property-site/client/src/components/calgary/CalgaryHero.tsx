/**
 * CalgaryHero — Full-bleed hero with Ken Burns slideshow
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * First impression prioritizes one property statement and the Guest Sign In action.
 * Secondary booking and neighbourhood utilities follow below. No dashes or hyphens.
 */
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { calgaryHeroPhotos, calgaryListing } from "@/lib/calgaryData";
import { KeyRound, Map } from "lucide-react";
import { Link } from "wouter";

export default function CalgaryHero() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setCurrent((c) => (c + 1) % calgaryHeroPhotos.length), 6000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="relative w-full h-screen min-h-[600px] max-h-[900px] overflow-hidden">
      {/* Background slideshow with Ken Burns */}
      <AnimatePresence mode="sync">
        <motion.div
          key={current}
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1.03 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: [0.23, 1, 0.32, 1] }}
          className="absolute inset-0"
        >
          <img
            src={calgaryHeroPhotos[current]}
            alt={`${calgaryListing.title} interior view ${current + 1}`}
            className="w-full h-full object-cover"
            fetchPriority={current === 0 ? "high" : "auto"}
            decoding={current === 0 ? "sync" : "async"}
          />
        </motion.div>
      </AnimatePresence>

      {/* Gradient overlay — darker on left for text legibility */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-black/15" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

      {/* Main content — left anchored */}
      <div className="absolute inset-0 flex items-end pb-16 sm:pb-20 z-10">
        <div className="w-full px-6 sm:px-10 lg:px-16">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-2xl"
          >
            {/* Eyebrow */}
            <div className="mb-3 h-px w-14 bg-[#B55432]" />
            <p
              className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-[#d6815e]"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              RoyalSTR · Currie, Calgary
            </p>

            {/* Main title */}
            <h1
              className="text-white font-extrabold leading-[0.92] mb-4"
              style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: "clamp(2.8rem, 7vw, 5.5rem)",
                letterSpacing: "-0.03em",
                textShadow: "0 2px 20px rgba(0,0,0,0.4)",
              }}
            >
              Striking<br />
              Inner City Condo
            </h1>

            {/* Tagline */}
            <p
              className="text-white/80 text-lg sm:text-xl mb-6 max-w-lg"
              style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
            >
              {calgaryListing.tagline}
            </p>

            {/* Guest access is the only Burnt Sienna action in the first view. */}
            <div>
              <a
                href="/currie-guest-guide"
                className="guest-sign-in-shimmer inline-flex items-center gap-2 border border-[#e9b49c] px-7 py-3.5 text-sm font-extrabold text-white transition-all duration-200 active:scale-[0.97]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                <KeyRound className="h-4 w-4" />
                Guest Sign In
              </a>
            </div>

            {/* Secondary utilities are intentionally quieter than guest access. */}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
              <a
                href={calgaryListing.airbnbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border-b border-white/45 pb-1 font-bold text-white/85 transition-colors hover:border-[#d6815e] hover:text-white"
                style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "0.02em" }}
              >
                Book on Airbnb
              </a>
              <Link
                href="/calgary-currie/neighbourhood"
                className="inline-flex items-center gap-2 border-b border-[#d6815e] pb-1 font-bold text-white transition-colors hover:text-[#f1b89f]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                <Map className="h-4 w-4 text-[#d6815e]" />
                Explore the Neighbourhood Guide
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Slide indicators */}
      <div className="absolute bottom-6 right-6 sm:right-10 z-20 flex gap-1.5">
        {calgaryHeroPhotos.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrent(i)}
            className={`transition-all duration-300 rounded-full ${
              i === current
                ? "w-5 h-1.5 bg-[#B55432]"
                : "w-1.5 h-1.5 bg-white/40 hover:bg-white/70"
            }`}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>

      {/* Scroll cue */}
      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 text-white/50"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M10 4v12M4 10l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </motion.div>
    </section>
  );
}
