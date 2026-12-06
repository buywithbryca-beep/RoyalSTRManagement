/**
 * CalgaryDisclaimer — Site-wide disclaimer banner
 * Design: Burnt Sienna accent, dismissible
 * No dashes or hyphens in visible text
 */
import { useState } from "react";
import { X } from "lucide-react";

export default function CalgaryDisclaimer() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <div
      className="w-full z-50 sticky top-0"
      style={{ background: "oklch(0.18 0.01 55)", borderBottom: "1px solid oklch(0.60 0.12 42 / 0.4)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
        <p
          className="text-[oklch(0.85_0.005_80)] text-xs leading-snug"
          style={{ fontFamily: "'Outfit', sans-serif" }}
        >
          <span className="font-bold text-[oklch(0.60_0.12_42)]">Important:</span>{" "}
          Please verify all details with the host on Airbnb before making any decisions. All figures are estimates and not guaranteed.
        </p>
        <button
          onClick={() => setVisible(false)}
          className="text-[oklch(0.50_0.01_55)] hover:text-[oklch(0.85_0.005_80)] transition-colors flex-shrink-0"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
