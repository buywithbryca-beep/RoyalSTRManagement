/**
 * NearbyAmenities — points of interest with distance and category
 * Design: Ivory & Deep Teal · teal panel background · FIFA venue highlighted
 * Fan Zone waterfront image: full-width hero treatment
 * Werks Building + amphitheatre: side-by-side below
 */
import { motion } from "framer-motion";
import { listing, fanzoneImages, werksBuilding } from "@/lib/listingData";
import { Train, ShoppingCart, Store, Waves, Landmark, Hospital, Coffee, Plane, Building2, MapPin } from "lucide-react";

const iconMap: Record<string, React.ReactNode> = {
  train: <Train className="w-5 h-5" />,
  stadium: <span className="text-lg">🏟️</span>,
  shopping: <ShoppingCart className="w-5 h-5" />,
  store: <Store className="w-5 h-5" />,
  water: <Waves className="w-5 h-5" />,
  market: <Landmark className="w-5 h-5" />,
  hospital: <Hospital className="w-5 h-5" />,
  coffee: <Coffee className="w-5 h-5" />,
  plane: <Plane className="w-5 h-5" />,
  city: <Building2 className="w-5 h-5" />,
};

const categoryColors: Record<string, string> = {
  "FIFA Venue": "bg-[oklch(0.74_0.09_78)] text-[oklch(0.18_0.01_60)]",
  "Transit": "bg-[oklch(0.32_0.07_200)] text-white",
  "Grocery": "bg-emerald-100 text-emerald-800",
  "Retail": "bg-blue-100 text-blue-800",
  "Recreation": "bg-cyan-100 text-cyan-800",
  "Culture": "bg-purple-100 text-purple-800",
  "Medical": "bg-red-100 text-red-800",
  "Dining and Shops": "bg-orange-100 text-orange-800",
  "District": "bg-slate-100 text-slate-800",
};

export default function NearbyAmenities() {
  return (
    <section className="bg-[oklch(0.32_0.07_200)] teal-panel">

      {/* ── FIFA Fan Zone HERO image ── full-width, tall, cinematic */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
        className="relative w-full overflow-hidden"
        style={{ height: "clamp(340px, 55vw, 680px)" }}
      >
        <img
          src={fanzoneImages[0]}
          alt="FIFA World Cup 2026 Fan Zone, Vancouver waterfront"
          className="w-full h-full object-cover object-center"
          style={{ transform: "scale(1.02)" }}
        />
        {/* Deep gradient for text legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-[oklch(0.14_0.005_200)]/90 via-[oklch(0.14_0.005_200)]/30 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[oklch(0.14_0.005_200)]/50 via-transparent to-transparent" />

        {/* Text overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-10 lg:p-14">
          <div className="max-w-7xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.2 }}
            >
              <div className="inline-block bg-[oklch(0.74_0.09_78)] text-[oklch(0.18_0.01_60)] text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1 rounded mb-3">
                ⚽ FIFA Fan Zone · Vancouver
              </div>
              <h2
                className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white mb-2"
                style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.03em" }}
              >
                Steps from the Action
              </h2>
              <p
                className="text-white/70 text-lg max-w-xl"
                style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
              >
                The Vancouver Fan Zone brings the World Cup atmosphere to the waterfront, minutes from your door.
              </p>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* ── Building + Amphitheatre row ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12"
        >
          {/* Werks Building */}
          <div className="relative rounded-xl overflow-hidden group" style={{ minHeight: "280px" }}>
            <img
              src={werksBuilding}
              alt="The Werks Building at 555 West 7th Avenue, Vancouver"
              className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
              style={{ minHeight: "280px", marginTop: "-1px" }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <p className="text-white font-bold text-base">The Werks Building</p>
              <p className="text-white/60 text-sm">555 West 7th Avenue, Fairview</p>
            </div>
          </div>

          {/* Amphitheatre Fan Fest */}
          <div className="relative rounded-xl overflow-hidden group" style={{ minHeight: "280px" }}>
            <img
              src={fanzoneImages[1]}
              alt="FIFA World Cup 2026 Fan Zone outdoor amphitheatre"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              style={{ minHeight: "280px" }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <span className="inline-block bg-[oklch(0.74_0.09_78)] text-[oklch(0.18_0.01_60)] text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded mb-2">⚽ Fan Fest</span>
              <p className="text-white font-bold text-base">Open Air Fan Fest Amphitheatre</p>
              <p className="text-white/60 text-sm">Live screenings and World Cup celebrations</p>
            </div>
          </div>
        </motion.div>

        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-8"
        >
          <div className="w-12 h-0.5 bg-[oklch(0.74_0.09_78)] mb-4" />
          <h3
            className="text-2xl sm:text-3xl font-extrabold text-white mb-2"
            style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
          >
            Location and Nearby
          </h3>
          <p
            className="text-white/60 text-base"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            Fairview, one of Vancouver's most walkable and connected neighbourhoods.
          </p>
        </motion.div>

        {/* POI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {listing.nearbyPOI.map((poi, i) => (
            <motion.div
              key={poi.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.07, duration: 0.5 }}
              className={`bg-white/8 border rounded-lg p-4 flex items-start gap-3 ${
                poi.category === "FIFA Venue"
                  ? "border-[oklch(0.74_0.09_78)]/60 bg-[oklch(0.74_0.09_78)]/10"
                  : "border-white/15"
              }`}
            >
              <div className={`shrink-0 w-9 h-9 rounded flex items-center justify-center ${
                poi.category === "FIFA Venue" ? "bg-[oklch(0.74_0.09_78)]/20 text-[oklch(0.74_0.09_78)]" : "bg-white/10 text-white/70"
              }`}>
                {iconMap[poi.icon] ?? <MapPin className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <p className={`font-semibold text-sm leading-tight ${poi.category === "FIFA Venue" ? "text-[oklch(0.74_0.09_78)]" : "text-white"}`}>
                  {poi.name}
                </p>
                <p className="text-white/50 text-xs mt-0.5">{poi.distance}</p>
                <span className={`inline-block mt-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${categoryColors[poi.category] ?? "bg-white/10 text-white"}`}>
                  {poi.category}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Address block */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-10 mb-10 bg-white/8 border border-white/15 rounded-lg p-5 flex flex-wrap gap-6 items-center"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/50 mb-1">Full Address</p>
            <p className="text-white font-semibold">555 West 7th Avenue, Penthouse</p>
            <p className="text-white/60 text-sm">Fairview, Vancouver BC V5Z 1B4</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/50 mb-1">Nearest SkyTrain</p>
            <p className="text-white font-semibold">Olympic Village Station</p>
            <p className="text-white/60 text-sm">Canada Line · 1 block</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/50 mb-1">FIFA Venue</p>
            <p className="text-[oklch(0.74_0.09_78)] font-semibold">BC Place Stadium</p>
            <p className="text-white/60 text-sm">12 min walk · 7 matches</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
