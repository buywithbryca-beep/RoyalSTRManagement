/**
 * CalgaryAmenities — editorial local directory for nearby Calgary points of interest.
 * Design: Chalk White + Charcoal + selective Burnt Sienna (Editorial Modernism).
 * No dashes or hyphens in visible text
 */
import { motion } from "framer-motion";
import { MapPin } from "lucide-react";
import { calgaryAmenities } from "@/lib/calgaryData";

const categoryColors: Record<string, string> = {
  City: "#596B64",
  Shopping: "#B55432",
  Dining: "#8C613A",
  Culture: "#5E6970",
  Recreation: "#6B8051",
  Nature: "#537153",
  Education: "#59707A",
  "Day Trip": "#8C613A",
};

export default function CalgaryAmenities() {
  return (
    <section
      id="location"
      className="py-16 sm:py-24"
      style={{ background: "oklch(0.98 0.005 80)" }}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="mb-10 max-w-3xl border-t-2 border-[#B55432] pt-5">
          <p
            className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Location and Nearby
          </p>
          <h2
            className="text-[oklch(0.18_0.008_60)] font-extrabold leading-tight"
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "clamp(1.8rem, 4vw, 3rem)",
letterSpacing: "-0.02em",
          }}
        >
          Everything Within Reach
          </h2>
          <p
            className="text-[oklch(0.45_0.01_60)] mt-3 text-base max-w-xl"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            Located in Calgary's award winning Currie community. Walkable, vibrant, and perfectly positioned for exploring the city and beyond.
          </p>
        </div>

        {/* Local-host editorial note */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-10 border border-white/10 bg-[#211D1A] p-6 shadow-[6px_6px_0_rgba(181,84,50,0.18)] sm:p-8"
          style={{
            borderLeft: "4px solid oklch(0.60 0.12 42)",
          }}
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D7A56C]" style={{ fontFamily: "'Outfit', sans-serif" }}>A Currie Starting Point</p>
          <p
            className="mt-3 text-[#F4EFE8] text-base leading-relaxed"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Currie blends modern living with walkable amenities, green spaces, and a rich military heritage. Guests are steps from Veranda at The Stables, a popular family friendly brewery, and minutes from Marda Loop, Mount Royal University, Downtown Calgary, Glenmore Reservoir, and The Military Museums. With easy access to major roadways, Currie is an ideal home base for exploring Calgary and Canmore.
          </p>
        </motion.div>

        <div className="mb-5 flex items-end justify-between gap-4 border-b border-[#d7cbbd] pb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#B55432]" style={{ fontFamily: "'Outfit', sans-serif" }}>Local Directory</p>
            <p className="mt-1 text-sm text-[#5d554e]" style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}>Useful nearby places, organized for the way a stay actually unfolds.</p>
          </div>
        </div>

        {/* Curated place directory */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {calgaryAmenities.map((poi, i) => (
            <motion.div
              key={poi.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05, duration: 0.5 }}
              className="flex min-h-[106px] items-start gap-3 border-l-2 border-[#B55432] bg-[#F4EFE8] p-4 shadow-[0_8px_18px_rgba(33,29,26,0.05)]"
              style={{
                border: "1px solid oklch(0.88 0.015 70)",
                borderLeft: "2px solid #B55432",
              }}
            >
              <span className="text-2xl flex-shrink-0 mt-0.5">{poi.icon}</span>
              <div className="min-w-0">
                <p
                  className="text-[oklch(0.18_0.008_60)] font-bold text-sm leading-snug"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  {poi.name}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <MapPin className="w-3 h-3 flex-shrink-0" style={{ color: categoryColors[poi.category] || "oklch(0.60 0.12 42)" }} />
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: categoryColors[poi.category] || "oklch(0.60 0.12 42)", fontFamily: "'Outfit', sans-serif" }}
                  >
                    {poi.distance}
                  </span>
                </div>
                <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#786c62]" style={{ fontFamily: "'Outfit', sans-serif" }}>{poi.category}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
