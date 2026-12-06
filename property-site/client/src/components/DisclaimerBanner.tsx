/**
 * DisclaimerBanner — site-wide sticky top bar
 * Design: Ivory & Deep Teal palette
 */
import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";

export default function DisclaimerBanner() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <div className="relative z-50 bg-[oklch(0.32_0.07_200)] text-white text-sm py-2.5 px-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <AlertTriangle className="shrink-0 w-4 h-4 text-[oklch(0.74_0.09_78)]" />
          <p className="text-xs sm:text-sm leading-snug">
            <span className="font-semibold">Important:</span> Please verify all details with the listing{" "}
            <span className="font-semibold">REALTOR®</span> before making any decisions. All figures are estimates and not guaranteed.
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="shrink-0 p-1 rounded hover:bg-white/10 transition-colors"
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
