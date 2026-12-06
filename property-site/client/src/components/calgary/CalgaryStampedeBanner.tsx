/**
 * CalgaryStampedeBanner — Stampede 2026 urgency banner
 * Design: Burnt Sienna + Chalk Cream (Editorial Modernism)
 * Dismissible. Appears above the disclaimer banner.
 * No dashes or hyphens in visible text.
 */
import { useState } from "react";
import { X } from "lucide-react";

export default function CalgaryStampedeBanner() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <div
      className="w-full z-[60] sticky top-0"
      style={{
        background: "oklch(0.60 0.12 42)",
        borderBottom: "1px solid oklch(0.50 0.12 42)",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {/* Stampede icon */}
          <span
            className="flex-shrink-0 text-white/90 text-base"
            aria-hidden="true"
          >
            🤠
          </span>
          <p
            className="text-white text-xs leading-snug"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            <span className="font-extrabold tracking-wide uppercase text-[10px] mr-1.5">
              Stampede 2026:
            </span>
            Final availability remaining for the July 3 to 12 window.{" "}
            <a
              href="https://www.airbnb.ca/rooms/1710667113351696863?guests=1&adults=1&s=67&unique_share_id=f3dc21a4-788b-41ab-94dd-eef69b7c0f57"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 font-bold hover:text-white/80 transition-colors"
            >
              Secure your private retreat from the festival grounds today.
            </a>
          </p>
        </div>
        <button
          onClick={() => setVisible(false)}
          className="text-white/70 hover:text-white transition-colors flex-shrink-0"
          aria-label="Dismiss Stampede banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
