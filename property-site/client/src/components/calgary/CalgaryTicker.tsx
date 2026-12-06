/**
 * CalgaryTicker — Continuous scroll ticker tape
 * Design: Burnt Sienna band with cream text, no dashes or hyphens
 */
import { calgaryTickerItems } from "@/lib/calgaryData";

export default function CalgaryTicker() {
  const doubled = [...calgaryTickerItems, ...calgaryTickerItems];

  return (
    <div
      className="w-full overflow-hidden py-3"
      style={{ background: "oklch(0.60 0.12 42)" }}
    >
      <div
        className="flex whitespace-nowrap"
        style={{
          animation: "tickerScroll 38s linear infinite",
          width: "max-content",
        }}
      >
        {doubled.map((item, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-3 text-white text-xs font-bold uppercase tracking-[0.18em] px-6"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            {item}
            <span className="text-white/40 text-base leading-none">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
