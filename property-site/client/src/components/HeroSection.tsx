/**
 * HeroSection — full-bleed slideshow with Ken Burns, price overlay, FIFA badge
 * Design: Ivory & Deep Teal · Low-Key dark image → white/light text
 * Title hierarchy: PENTHOUSE (giant) → address below → tagline → badges → CTAs
 */
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { heroImages, listing } from "@/lib/listingData";
import { Bed, Bath, Maximize, Users, ChevronDown } from "lucide-react";

const badges = [
  { icon: <Bed className="w-4 h-4" />, label: `${listing.bedrooms} Bedrooms` },
  { icon: <Bath className="w-4 h-4" />, label: `${listing.bathrooms} Bathrooms` },
  { icon: <Maximize className="w-4 h-4" />, label: `${listing.sqft.toLocaleString()} sq ft` },
  { icon: <Users className="w-4 h-4" />, label: `Sleeps ${listing.maxGuests}` },
];

export default function HeroSection() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setCurrent((c) => (c + 1) % heroImages.length);
    }, 6000);
    return () => clearInterval(t);
  }, []);

  const scrollToGallery = () => {
    document.querySelector("#gallery")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="relative h-screen min-h-[600px] max-h-[900px] overflow-hidden">
      {/* Slideshow */}
      <div className="absolute inset-0">
        <AnimatePresence mode="sync">
          <motion.div
            key={current}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <img
              src={heroImages[current]}
              alt={`555 West 7th Avenue, view ${current + 1}`}
              className="w-full h-full object-cover ken-burns"
              fetchPriority={current === 0 ? "high" : "auto"}
              decoding={current === 0 ? "sync" : "async"}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-transparent to-transparent" />

      {/* FIFA badge — top right */}
      <div className="absolute top-20 right-4 sm:right-8 z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.8, duration: 0.5 }}
          className="flex flex-col items-center bg-black/60 backdrop-blur-sm border border-[oklch(0.74_0.09_78)] rounded-lg px-3 py-2 text-center"
        >
          <svg className="w-8 h-8 mb-1" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M16 2L18.5 9H26L20 13.5L22.5 20.5L16 16L9.5 20.5L12 13.5L6 9H13.5L16 2Z" fill="oklch(0.74 0.09 78)" />
            <rect x="12" y="22" width="8" height="3" rx="1" fill="oklch(0.74 0.09 78)" />
            <rect x="10" y="25" width="12" height="2" rx="1" fill="oklch(0.74 0.09 78)" />
            <rect x="13" y="27" width="6" height="3" rx="1" fill="oklch(0.74 0.09 78)" />
          </svg>
          <span className="text-[oklch(0.74_0.09_78)] font-bold text-xs tracking-widest uppercase">FIFA</span>
          <span className="text-white text-xs font-semibold">World Cup 2026</span>
          <span className="text-white/70 text-[10px]">Vancouver Host City</span>
        </motion.div>
      </div>

      {/* Content — bottom left */}
      <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-10 lg:p-14">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
          >
            {/* Neighbourhood tag */}
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[oklch(0.74_0.09_78)] text-xs font-bold tracking-[0.2em] uppercase">
                Fairview · Vancouver BC
              </span>
            </div>

            {/* PENTHOUSE — giant headline */}
            <h1
              className="font-extrabold text-white leading-none mb-1"
              style={{
                fontFamily: "'Outfit', sans-serif",
                letterSpacing: "-0.04em",
                fontSize: "clamp(3.5rem, 10vw, 7rem)",
              }}
            >
              Penthouse
            </h1>

            {/* Address — secondary line */}
            <p
              className="text-white/70 font-medium mb-3"
              style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: "clamp(1rem, 2.5vw, 1.5rem)",
                letterSpacing: "-0.01em",
              }}
            >
              555 West 7th Avenue · Whole Floor · 8th Floor
            </p>

            {/* Tagline in Lora italic */}
            <p
              className="text-base sm:text-lg text-white/75 mb-6"
              style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
            >
              {listing.tagline}
            </p>

            {/* Badges row */}
            <div className="flex flex-wrap gap-2 mb-8">
              {badges.map((b, i) => (
                <motion.div
                  key={b.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.08, duration: 0.4 }}
                  className="flex items-center gap-1.5 bg-white/15 backdrop-blur-sm border border-white/25 rounded px-3 py-1.5 text-white text-sm font-medium"
                >
                  {b.icon}
                  {b.label}
                </motion.div>
              ))}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65, duration: 0.4 }}
                className="flex items-center gap-1.5 bg-[oklch(0.74_0.09_78)]/90 backdrop-blur-sm border border-[oklch(0.74_0.09_78)] rounded px-3 py-1.5 text-white text-sm font-bold"
              >
                ⚽ FIFA 2026 Ready
              </motion.div>
            </div>

            {/* CTA buttons */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.4 }}
              className="flex flex-wrap gap-3"
            >
              <a
                href="#booking"
                onClick={(e) => {
                  e.preventDefault();
                  document.querySelector("#booking")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center gap-2 bg-[oklch(0.32_0.07_200)] hover:bg-[oklch(0.42_0.07_200)] text-white font-semibold px-6 py-3 rounded transition-all duration-200 text-sm"
              >
                Book a Stay
              </a>
              <a
                href="#gallery"
                onClick={(e) => {
                  e.preventDefault();
                  document.querySelector("#gallery")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/30 text-white font-semibold px-6 py-3 rounded transition-all duration-200 text-sm"
              >
                View Photos
              </a>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  document.querySelector("#contact")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/30 text-white font-semibold px-6 py-3 rounded transition-all duration-200 text-sm"
              >
                Contact Agent
              </a>
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Slide indicators */}
      <div className="absolute bottom-6 right-6 sm:right-10 flex gap-1.5">
        {heroImages.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrent(i)}
            className={`w-1.5 h-1.5 rounded-full transition-all ${
              i === current ? "bg-[oklch(0.74_0.09_78)] w-4" : "bg-white/40"
            }`}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>

      {/* Scroll cue */}
      <button
        onClick={scrollToGallery}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white/50 hover:text-white/80 transition-colors animate-bounce"
        aria-label="Scroll down"
      >
        <ChevronDown className="w-6 h-6" />
      </button>
    </section>
  );
}
