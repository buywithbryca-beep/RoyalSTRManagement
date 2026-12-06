/**
 * VirtuallyStaged — separate section with prominent disclaimer badges
 * Design: Ivory & Deep Teal · amber warning tone for staging badge
 */
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useCallback } from "react";
import { virtuallyStaged } from "@/lib/listingData";
import { X, ChevronLeft, ChevronRight, ZoomIn, Info } from "lucide-react";

export default function VirtuallyStaged() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const prev = useCallback(() => {
    setLightboxIndex((i) => (i === null ? null : (i - 1 + virtuallyStaged.length) % virtuallyStaged.length));
  }, []);

  const next = useCallback(() => {
    setLightboxIndex((i) => (i === null ? null : (i + 1) % virtuallyStaged.length));
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (lightboxIndex === null) return;
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [lightboxIndex, prev, next]);

  useEffect(() => {
    document.body.style.overflow = lightboxIndex !== null ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [lightboxIndex]);

  return (
    <section className="py-20 bg-[oklch(0.93_0.005_80)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-6"
        >
          <div className="w-12 h-0.5 bg-[oklch(0.74_0.09_78)] mb-4" />
          <h2
            className="text-3xl sm:text-4xl font-extrabold text-[oklch(0.18_0.01_60)] mb-3"
            style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
          >
            Virtually Staged
          </h2>
          <p
            className="text-base text-[oklch(0.52_0.015_60)] lora-italic mb-4"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            Explore the possibilities of this space with professionally staged concepts.
          </p>

          {/* Prominent disclaimer */}
          <div className="flex items-start gap-3 bg-amber-50 border border-amber-300 rounded p-4 max-w-2xl">
            <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-800 mb-0.5">Virtually Staged · Illustrative Purposes Only</p>
              <p className="text-xs text-amber-700">
                These images have been digitally furnished to illustrate the potential of the space. They do not represent the current condition of the property. Please refer to the actual property photos above.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {virtuallyStaged.map((src, i) => (
            <motion.div
              key={src}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, duration: 0.5 }}
              className="relative group cursor-pointer"
              onClick={() => setLightboxIndex(i)}
            >
              {/* Staging badge */}
              <div className="absolute top-3 left-3 z-10 bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded shadow">
                Virtually Staged
              </div>

              <div className="overflow-hidden photo-frame">
                <img
                  src={src}
                  alt={`Virtually staged view ${i + 1}`}
                  className="w-full aspect-[4/3] object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-300 flex items-center justify-center">
                  <ZoomIn className="w-7 h-7 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 drop-shadow-lg" />
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
            onClick={() => setLightboxIndex(null)}
          >
            <button
              className="absolute top-4 right-4 text-white/70 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors z-10"
              onClick={() => setLightboxIndex(null)}
            >
              <X className="w-6 h-6" />
            </button>

            {/* Staging badge in lightbox */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-amber-500 text-white text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded shadow z-10">
              Virtually Staged · Illustrative Purposes Only
            </div>

            <button
              className="absolute left-3 sm:left-6 text-white/70 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors z-10"
              onClick={(e) => { e.stopPropagation(); prev(); }}
            >
              <ChevronLeft className="w-8 h-8" />
            </button>

            <motion.div
              key={lightboxIndex}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="max-w-5xl max-h-[80vh] mx-12 sm:mx-20 mt-8"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={virtuallyStaged[lightboxIndex]}
                alt={`Virtually staged ${lightboxIndex + 1}`}
                className="max-w-full max-h-[80vh] object-contain shadow-2xl"
              />
            </motion.div>

            <button
              className="absolute right-3 sm:right-6 text-white/70 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors z-10"
              onClick={(e) => { e.stopPropagation(); next(); }}
            >
              <ChevronRight className="w-8 h-8" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
