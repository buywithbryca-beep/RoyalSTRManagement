/**
 * PropertyReel — 16:9 cinematic photo reel between ticker and property details
 * Design: Ivory & Deep Teal · full-width 16:9 aspect ratio · auto-advancing with manual controls
 * Inspired by the reel sections used in prior listing projects
 */
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useCallback } from "react";
import { galleryPhotos, werksBuilding } from "@/lib/listingData";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Werks Building first, interior photos 2-11, then photos 0-1 at the end
const reelPhotos: string[] = [
  werksBuilding,
  ...galleryPhotos.slice(2, 11),
  galleryPhotos[0],
  galleryPhotos[1],
];

export default function PropertyReel() {
  const [current, setCurrent] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);

  const goTo = useCallback((index: number, dir: number) => {
    setDirection(dir);
    setCurrent(index);
  }, []);

  const prev = useCallback(() => {
    goTo((current - 1 + reelPhotos.length) % reelPhotos.length, -1);
  }, [current, goTo]);

  const next = useCallback(() => {
    goTo((current + 1) % reelPhotos.length, 1);
  }, [current, goTo]);

  // Auto advance
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setDirection(1);
      setCurrent((c) => (c + 1) % reelPhotos.length);
    }, 4500);
    return () => clearInterval(t);
  }, [paused]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [prev, next]);

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: d > 0 ? 60 : -60 }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => ({ opacity: 0, x: d > 0 ? -60 : 60 }),
  };

  return (
    <section
      className="w-full bg-[oklch(0.10_0.005_200)] relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* 16:9 container */}
      <div className="w-full" style={{ aspectRatio: "16/9", maxHeight: "85vh", overflow: "hidden", position: "relative" }}>
        <AnimatePresence custom={direction} mode="sync">
          <motion.div
            key={current}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.65, ease: [0.23, 1, 0.32, 1] }}
            className="absolute inset-0"
          >
            <img
              src={reelPhotos[current]}
              alt={`Property view ${current + 1}`}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            {/* Subtle vignette */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10" />
          </motion.div>
        </AnimatePresence>

        {/* Left arrow */}
        <button
          onClick={prev}
          className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 backdrop-blur-sm flex items-center justify-center text-white transition-all duration-200 hover:scale-110 active:scale-95"
          aria-label="Previous photo"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Right arrow */}
        <button
          onClick={next}
          className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 backdrop-blur-sm flex items-center justify-center text-white transition-all duration-200 hover:scale-110 active:scale-95"
          aria-label="Next photo"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Counter badge */}
        <div className="absolute top-4 right-4 z-10 bg-black/50 backdrop-blur-sm text-white text-xs font-semibold px-3 py-1 rounded-full">
          {current + 1} / {reelPhotos.length}
        </div>

        {/* Dot strip */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex gap-1.5">
          {reelPhotos.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i, i > current ? 1 : -1)}
              className={`transition-all duration-300 rounded-full ${
                i === current
                  ? "w-6 h-1.5 bg-[oklch(0.74_0.09_78)]"
                  : "w-1.5 h-1.5 bg-white/40 hover:bg-white/70"
              }`}
              aria-label={`Go to photo ${i + 1}`}
            />
          ))}
        </div>

        {/* Progress bar */}
        {!paused && (
          <motion.div
            key={`progress-${current}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 4.5, ease: "linear" }}
            className="absolute bottom-0 left-0 right-0 h-0.5 bg-[oklch(0.74_0.09_78)] origin-left z-10"
          />
        )}
      </div>

      {/* Thumbnail strip */}
      <div className="flex gap-1 overflow-x-auto scrollbar-none bg-[oklch(0.10_0.005_200)] px-2 py-2">
        {reelPhotos.map((src, i) => (
          <button
            key={i}
            onClick={() => goTo(i, i > current ? 1 : -1)}
            className={`shrink-0 w-16 h-10 sm:w-20 sm:h-12 rounded overflow-hidden transition-all duration-200 ${
              i === current
                ? "ring-2 ring-[oklch(0.74_0.09_78)] opacity-100"
                : "opacity-50 hover:opacity-80"
            }`}
          >
            <img src={src} alt={`Thumbnail ${i + 1}`} className="w-full h-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
    </section>
  );
}
