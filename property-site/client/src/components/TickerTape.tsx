/**
 * TickerTape — continuous horizontal scroll of property highlights
 * Design: Ivory & Deep Teal palette — teal background, gold separators
 */
import { tickerItems } from "@/lib/listingData";

export default function TickerTape() {
  // Double the items so the loop is seamless
  const doubled = [...tickerItems, ...tickerItems];

  return (
    <div className="bg-[oklch(0.32_0.07_200)] py-3 overflow-hidden relative">
      {/* Fade edges */}
      <div className="absolute left-0 top-0 bottom-0 w-12 bg-gradient-to-r from-[oklch(0.32_0.07_200)] to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-[oklch(0.32_0.07_200)] to-transparent z-10 pointer-events-none" />

      <div className="ticker-inner flex items-center gap-0">
        {doubled.map((item, i) => (
          <span key={i} className="flex items-center shrink-0">
            <span className="text-white text-sm font-medium tracking-wide whitespace-nowrap px-4">
              {item}
            </span>
            <span className="text-[oklch(0.74_0.09_78)] text-lg font-bold shrink-0">⚽</span>
          </span>
        ))}
      </div>
    </div>
  );
}
