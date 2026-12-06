/**
 * CalgaryFooter — Footer with RoyalSTR branding and disclaimers
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * No dashes or hyphens in visible text
 */
import { calgaryListing } from "@/lib/calgaryData";

export default function CalgaryFooter() {
  return (
    <footer
      className="py-12 sm:py-16"
      style={{ background: "oklch(0.10 0.008 55)" }}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 mb-10">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-10 h-10 rounded-sm flex items-center justify-center"
                style={{ background: "oklch(0.60 0.12 42)" }}
              >
                <span
                  className="text-white font-extrabold text-lg"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  R
                </span>
              </div>
              <div>
                <p
                  className="text-[oklch(0.98_0.005_80)] font-extrabold text-lg leading-none"
                  style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
                >
                  RoyalSTR
                </p>
                <p
                  className="text-[oklch(0.50_0.01_55)] text-[10px] uppercase tracking-wider"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  Premium Stays
                </p>
              </div>
            </div>
            <p
              className="text-[oklch(0.50_0.01_55)] text-xs leading-relaxed"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Professionally managed short term rentals in Calgary and Vancouver. Great hospitality is in the details.
            </p>
          </div>

          {/* Property */}
          <div>
            <p
              className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.2em] mb-3"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              This Property
            </p>
            <p
              className="text-[oklch(0.92_0.005_80)] font-semibold text-sm mb-1"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              {calgaryListing.title}
            </p>
            <p
              className="text-[oklch(0.50_0.01_55)] text-xs"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              {calgaryListing.address}
            </p>
            <p
              className="text-[oklch(0.50_0.01_55)] text-xs"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              {calgaryListing.city}
            </p>
            <p
              className="text-[oklch(0.50_0.01_55)] text-xs mt-2"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Registration: {calgaryListing.registration}
            </p>
          </div>

          {/* Links */}
          <div>
            <p
              className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.2em] mb-3"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Quick Links
            </p>
            <ul className="space-y-2">
              {[
                { label: "Book on Airbnb", href: calgaryListing.airbnbUrl },
                { label: "View Gallery", href: "#gallery" },
                { label: "Location and Nearby", href: "#location" },
                { label: "Contact Host", href: "#contact" },
              ].map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target={link.href.startsWith("http") ? "_blank" : undefined}
                    rel={link.href.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="text-[oklch(0.50_0.01_55)] text-xs hover:text-[oklch(0.60_0.12_42)] transition-colors"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div
          className="h-px mb-8"
          style={{ background: "oklch(0.22 0.01 55)" }}
        />

        {/* Legal */}
        <div className="space-y-3">
          <p
            className="text-[oklch(0.35_0.008_55)] text-[11px] leading-relaxed"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            All nightly rates, availability, and booking terms are subject to change. Please verify all details directly on Airbnb or by contacting RoyalSTR before making any decisions. All figures shown are estimates only.
          </p>
          <p
            className="text-[oklch(0.35_0.008_55)] text-[11px] leading-relaxed"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            This property is located in a residential condominium building. Guests must comply with all building rules and quiet hours. No parties, events, smoking, or pets permitted. Only registered guests are permitted on the property.
          </p>
          <p
            className="text-[oklch(0.28_0.008_55)] text-[10px]"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            &copy; {new Date().getFullYear()} RoyalSTR. All rights reserved. Managed by RoyalSTR. Hosted on Airbnb.
          </p>
        </div>
      </div>
    </footer>
  );
}
