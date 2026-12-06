/**
 * CalgaryReel — 16:9 cinematic property slideshow
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * Building exterior first, no dashes or hyphens
 */
import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { calgaryReelPhotos } from "@/lib/calgaryData";

export default function CalgaryReel() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = calgaryReelPhotos.length;

  const next = useCallback(() => setCurrent((c) => (c + 1) % total), [total]);
  const prev = useCallback(() => setCurrent((c) => (c - 1 + total) % total), [total]);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(next, 4500);
    return () => clearInterval(t);
  }, [paused, next]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next, prev]);

  return (
    <section
      className="py-16 sm:py-24"
      style={{ background: "oklch(0.14 0.01 55)" }}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10">
        {/* Section header */}
        <div className="mb-8">
          <p
            className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Property Tour
          </p>
          <h2
            className="text-[oklch(0.98_0.005_80)] font-extrabold leading-tight"
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "clamp(1.8rem, 4vw, 3rem)",
              letterSpacing: "-0.02em",
            }}
          >
            Inside the Space
          </h2>
        </div>

        {/* 16:9 reel container */}
        <div
          className="relative w-full overflow-hidden rounded-sm"
          style={{ aspectRatio: "16/9" }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <AnimatePresence mode="sync">
            <motion.img
              key={current}
              src={calgaryReelPhotos[current]}
              alt={`Property view ${current + 1}`}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1.0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </AnimatePresence>

          {/* Progress bar */}
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/20 z-20">
            <motion.div
              key={current}
              className="h-full bg-[oklch(0.60_0.12_42)]"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: paused ? 0 : 4.5, ease: "linear" }}
            />
          </div>

          {/* Nav arrows */}
          <button
            onClick={prev}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 text-white flex items-center justify-center hover:bg-black/60 transition-all duration-200 active:scale-95"
            aria-label="Previous photo"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={next}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 text-white flex items-center justify-center hover:bg-black/60 transition-all duration-200 active:scale-95"
            aria-label="Next photo"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Counter */}
          <div className="absolute top-4 right-4 z-20 bg-black/50 backdrop-blur-sm text-white text-xs font-bold px-3 py-1.5 rounded" style={{ fontFamily: "'Outfit', sans-serif" }}>
            {current + 1} / {total}
          </div>
        </div>

        {/* Thumbnail strip */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
          {calgaryReelPhotos.map((src, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`flex-shrink-0 w-16 h-10 rounded overflow-hidden border-2 transition-all duration-200 ${
                i === current
                  ? "border-[oklch(0.60_0.12_42)] opacity-100"
                  : "border-transparent opacity-50 hover:opacity-80"
              }`}
            >
              <img src={src} alt={`Thumbnail ${i + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
