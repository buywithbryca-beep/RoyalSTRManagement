/**
 * CalgaryGallery — Room-grouped interior tour + Explore the Neighbourhood section
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * Interior photos grouped by room with labels; neighbourhood photos grouped by destination
 * Unified lightbox across all photos, arrow key navigation
 * No dashes or hyphens in visible text
 */
import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import {
  calgaryInteriorGroups,
  calgaryNeighbourhoodGroups,
  type NeighbourhoodGroup,
} from "@/lib/calgaryData";

// Build a flat index of all interior photos for the lightbox
const allInteriorPhotos = calgaryInteriorGroups.flatMap((g) => g.photos);

// Build a flat index of all neighbourhood photos for the lightbox
const allNeighbourhoodPhotos = calgaryNeighbourhoodGroups.flatMap((g) => g.photos);

// ── Descriptive alt text for SEO ──────────────────────────────────────────────
const interiorAlts: Record<string, string[]> = {
  "Living Room": [
    "Bright open concept living room in Currie Calgary condo with 75 inch Smart TV and Bose soundbar",
    "Modern living area with large area rug and contemporary furniture at 370 Dieppe Drive SW Calgary",
    "Spacious living room with natural light and stylish decor in Currie inner city condo Calgary",
    "Living room detail with art and accent decor in modern Calgary condo near Stampede",
  ],
  "Kitchen": [
    "Fully equipped modern kitchen with marble backsplash and stainless appliances in Calgary condo",
    "Kitchen with dark wood cabinetry and quartz countertops in Calgary inner city condo",
    "Full size kitchen with electric stove and premium finishes at 370 Dieppe Drive SW Calgary",
    "Kitchen island with pendant lighting in modern Currie Calgary condo near Marda Loop",
    "Kitchen overview showing open plan layout in Currie Calgary short term rental",
  ],
  "Coffee Station": [
    "Nespresso and Keurig coffee station in Currie Calgary condo at 370 Dieppe Drive SW",
  ],
  "Welcome Snacks": [
    "Complimentary welcome snack basket for guests in RoyalSTR Calgary Currie rental",
  ],
  "Bedroom 1": [
    "Primary bedroom with queen bed and upholstered headboard in Currie Calgary condo",
    "Master bedroom with large window and natural light at 370 Dieppe Drive SW Calgary",
    "Bedroom detail with quality linens and bedside lighting in RoyalSTR Calgary rental",
    "Primary bedroom with mirrored closet and contemporary decor in Calgary inner city condo",
  ],
  "Bedroom 2": [
    "Second bedroom with twin bed and flexible sleeping arrangement in Currie Calgary condo",
  ],
  "Bathroom": [
    "Full bathroom with bathtub and gold fixtures in modern Calgary Currie condo",
    "Bathroom vanity with premium toiletries in RoyalSTR Calgary short term rental",
    "Walk in shower with glass door in Currie Calgary condo at 370 Dieppe Drive SW",
    "Bathroom detail with modern fixtures in Calgary inner city rental near Stampede",
  ],
  "Balcony": [
    "Private furnished balcony with outdoor seating at 370 Dieppe Drive SW Calgary",
    "Balcony with green privacy screen and city views in Currie Calgary condo",
    "Outdoor balcony with drinks setup in RoyalSTR Calgary inner city rental near Stampede",
  ],
};

// Alt text per neighbourhood group and photo index
const neighbourhoodAlts: Record<string, string[]> = {
  "Building Exterior": [
    "Exterior of 370 Dieppe Drive SW in Currie Calgary community",
    "Modern condo building facade at 370 Dieppe Drive SW Currie Calgary",
    "Street view of Currie community condo building in Calgary SW",
    "Building entrance and landscaping at 370 Dieppe Drive SW Calgary",
  ],
  "Veranda at The Stables": [
    "Veranda at The Stables craft brewery patio steps from 370 Dieppe Drive SW Calgary",
    "Outdoor patio seating at Veranda at The Stables brewery in Currie Calgary",
    "Craft beer and patio atmosphere at The Stables brewery across from Currie condo Calgary",
  ],
  "Marda Loop and Garrison Woods": [
    "Marda Loop boutique shopping district in Calgary SW near Currie community",
    "Marda Loop restaurants and patios in Calgary inner city near 370 Dieppe Drive",
    "Garrison Woods tree lined street in Calgary near Currie community",
    "Garrison Woods park and green space in Calgary SW neighbourhood",
    "Outdoor dining and local cafes in Marda Loop Calgary near Currie rental",
    "Marda Loop community street scene in Calgary near RoyalSTR short term rental",
    "Local shops and walkable streets in Marda Loop Calgary 5 minutes from Currie condo",
  ],
  "The Military Museums": [
    "The Military Museums exterior in Calgary SW near Currie community and 370 Dieppe Drive",
  ],
};

function getAlt(room: string, idx: number): string {
  return interiorAlts[room]?.[idx] ?? `${room} in Currie Calgary condo at 370 Dieppe Drive SW`;
}

function getNeighbourhoodAlt(groupName: string, idx: number): string {
  return (
    neighbourhoodAlts[groupName]?.[idx] ??
    `${groupName} near Currie Calgary at 370 Dieppe Drive SW`
  );
}

export default function CalgaryGallery() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxPool, setLightboxPool] = useState<string[]>([]);

  const openInterior = useCallback((globalIndex: number) => {
    setLightboxPool(allInteriorPhotos);
    setLightboxIndex(globalIndex);
  }, []);

  const openNeighbourhood = useCallback((globalIndex: number) => {
    setLightboxPool(allNeighbourhoodPhotos);
    setLightboxIndex(globalIndex);
  }, []);

  const close = useCallback(() => setLightboxIndex(null), []);
  const next = useCallback(
    () =>
      setLightboxIndex((i) =>
        i !== null ? (i + 1) % lightboxPool.length : null
      ),
    [lightboxPool.length]
  );
  const prev = useCallback(
    () =>
      setLightboxIndex((i) =>
        i !== null ? (i - 1 + lightboxPool.length) % lightboxPool.length : null
      ),
    [lightboxPool.length]
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [lightboxIndex, close, next, prev]);

  // Running counter for interior photos to build global lightbox index
  let interiorRunningIndex = 0;

  return (
    <>
      {/* ── Interior Tour ── */}
      <section
        id="gallery"
        className="py-16 sm:py-24"
        style={{ background: "oklch(0.96 0.008 75)" }}
      >
        <div className="max-w-7xl mx-auto px-6 sm:px-10">
          {/* Header */}
          <div className="mb-12">
            <p
              className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Property Tour
            </p>
            <h2
              className="text-[oklch(0.18_0.008_60)] font-extrabold leading-tight"
              style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: "clamp(1.8rem, 4vw, 3rem)",
                letterSpacing: "-0.02em",
              }}
            >
              Inside the Space
            </h2>
            <p
              className="text-[oklch(0.45_0.01_60)] mt-2 text-sm"
              style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
            >
              Click any photo to view full screen. Use arrow keys to navigate.
            </p>
          </div>

          {/* Room groups */}
          <div className="space-y-14">
            {calgaryInteriorGroups.map((group, groupIndex) => {
              const groupStartIndex = interiorRunningIndex;
              interiorRunningIndex += group.photos.length;

              return (
                <article key={group.room} className="border-t border-[#d7cbbd] pt-5 first:border-t-0 first:pt-0">
                  {/* Room label row */}
                  <div className="flex items-center gap-4 mb-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#B55432]" style={{ fontFamily: "'Outfit', sans-serif" }}>Room {String(groupIndex + 1).padStart(2, "0")}</span>
                    <h3
                      className="text-[oklch(0.18_0.008_60)] font-bold text-lg"
                      style={{
                        fontFamily: "'Outfit', sans-serif",
                        letterSpacing: "-0.01em",
                      }}
                    >
                      {group.room}
                    </h3>
                    <div
                      className="flex-1 h-px"
                      style={{ background: "oklch(0.85 0.015 70)" }}
                    />
                    <span
                      className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-widest"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {group.photos.length}{" "}
                      {group.photos.length === 1 ? "photo" : "photos"}
                    </span>
                  </div>

                  {/* Room sublabel */}
                  {group.label && (
                    <p
                      className="text-[oklch(0.50_0.01_60)] text-xs mb-4"
                      style={{
                        fontFamily: "'Lora', Georgia, serif",
                        fontStyle: "italic",
                      }}
                    >
                      {group.label}
                    </p>
                  )}

                  {/* Photos grid */}
                  <div className={`grid grid-cols-2 gap-3 ${group.photos.length === 1 ? "max-w-2xl" : "lg:grid-cols-4"}`}>
                    {group.photos.map((src, photoIdx) => {
                      const globalIdx = groupStartIndex + photoIdx;
                      const isLead = photoIdx === 0;
                      return (
                        <motion.div
                          key={src}
                          initial={{ opacity: 0, y: 12 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: photoIdx * 0.06, duration: 0.45 }}
                          className={`group cursor-pointer overflow-hidden rounded-sm ${isLead ? "col-span-2 lg:row-span-2" : ""}`}
                          style={{
                            border: "3px solid white",
                            boxShadow:
                              "0 4px 20px rgba(0,0,0,0.10), 0 1px 4px rgba(0,0,0,0.06)",
                          }}
                          onClick={() => openInterior(globalIdx)}
                        >
                          <div className={`relative overflow-hidden ${isLead ? "aspect-[4/3] lg:h-full lg:aspect-auto" : "aspect-[4/3]"}`}>
                            <img
                              src={src}
                              alt={getAlt(group.room, photoIdx)}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                              loading="lazy"
                            />
                            {isLead && (
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#211D1A]/90 via-[#211D1A]/30 to-transparent px-4 pb-4 pt-12 text-[#F4EFE8]">
                                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#d7a56c]">Featured Room</p>
                                <p className="mt-1 text-sm" style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}>{group.label ?? `A closer look at the ${group.room.toLowerCase()}.`}</p>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Explore the Neighbourhood ── */}
      <section
        id="explore"
        className="py-16 sm:py-24"
        style={{ background: "oklch(0.14 0.01 55)" }}
      >
        <div className="max-w-7xl mx-auto px-6 sm:px-10">
          {/* Header */}
          <div className="mb-12">
            <p
              className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Explore
            </p>
            <h2
              className="text-[oklch(0.98_0.005_80)] font-extrabold leading-tight"
              style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: "clamp(1.8rem, 4vw, 3rem)",
                letterSpacing: "-0.02em",
              }}
            >
              The Neighbourhood
            </h2>
            <p
              className="text-white/50 mt-2 text-sm"
              style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
            >
              Currie, Garrison Woods, Marda Loop, and beyond.
            </p>
          </div>

          {/* Destination groups */}
          <NeighbourhoodSection onOpen={openNeighbourhood} />
        </div>
      </section>

      {/* ── Unified Lightbox ── */}
      <AnimatePresence>
        {lightboxIndex !== null && lightboxPool.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/95"
            onClick={close}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="relative max-w-5xl max-h-[90vh] w-full mx-4"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={lightboxPool[lightboxIndex]}
                alt={`Photo ${lightboxIndex + 1}`}
                className="w-full h-full object-contain max-h-[85vh] rounded"
                style={{
                  border: "4px solid white",
                  boxShadow: "0 8px 60px rgba(0,0,0,0.6)",
                }}
              />

              <div
                className="absolute top-3 left-3 bg-black/60 text-white text-xs font-bold px-3 py-1.5 rounded"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {lightboxIndex + 1} / {lightboxPool.length}
              </div>

              <button
                onClick={close}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>

              <button
                onClick={(e) => { e.stopPropagation(); prev(); }}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
                aria-label="Previous"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                onClick={(e) => { e.stopPropagation(); next(); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
                aria-label="Next"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ── Neighbourhood grouped section ────────────────────────────────────────────
function NeighbourhoodSection({
  onOpen,
}: {
  onOpen: (globalIndex: number) => void;
}) {
  // Build running offset so each group's photos map to the correct global index
  let runningOffset = 0;

  return (
    <div className="space-y-14">
      {calgaryNeighbourhoodGroups.map((group: NeighbourhoodGroup) => {
        const groupOffset = runningOffset;
        runningOffset += group.photos.length;

        return (
          <div key={group.name}>
            {/* Destination header */}
            <div className="flex items-start gap-4 mb-1">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-0.5">
                  <h3
                    className="text-[oklch(0.98_0.005_80)] font-bold text-lg"
                    style={{
                      fontFamily: "'Outfit', sans-serif",
                      letterSpacing: "-0.01em",
                    }}
                  >
                    {group.name}
                  </h3>
                  <span
                    className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm"
                    style={{
                      fontFamily: "'Outfit', sans-serif",
                      background: "oklch(0.60_0.12_42)",
                      color: "white",
                    }}
                  >
                    {group.distance}
                  </span>
                </div>
                <p
                  className="text-white/45 text-xs"
                  style={{
                    fontFamily: "'Lora', Georgia, serif",
                    fontStyle: "italic",
                  }}
                >
                  {group.label}
                </p>
              </div>
              <div
                className="hidden sm:block flex-shrink-0 h-px w-24 mt-3"
                style={{ background: "rgba(255,255,255,0.15)" }}
              />
            </div>

            {/* Photos grid */}
            <div
              className={`mt-4 grid gap-3 ${
                group.photos.length === 1
                  ? "grid-cols-1 max-w-lg"
                  : group.photos.length === 2
                  ? "grid-cols-2"
                  : group.photos.length === 3
                  ? "grid-cols-3"
                  : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
              }`}
            >
              {group.photos.map((src, photoIdx) => {
                const globalIdx = groupOffset + photoIdx;
                return (
                  <motion.div
                    key={src}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: photoIdx * 0.06, duration: 0.5 }}
                    className="cursor-pointer group"
                    onClick={() => onOpen(globalIdx)}
                  >
                    <div
                      className="overflow-hidden rounded-sm transition-all duration-300 group-hover:-translate-y-1"
                      style={{
                        border: "3px solid rgba(255,255,255,0.12)",
                        boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
                      }}
                    >
                      <div className="overflow-hidden aspect-[4/3]">
                        <img
                          src={src}
                          alt={getNeighbourhoodAlt(group.name, photoIdx)}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          loading="lazy"
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
