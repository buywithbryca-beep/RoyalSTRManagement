/**
 * Footer — MLS® / REALTOR® trademarks, FIFA disclaimer, portability note
 * Design: Ivory & Deep Teal · dark teal panel
 */
import { listing } from "@/lib/listingData";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[oklch(0.14_0.005_200)] text-white/60 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 mb-8">
          {/* Branding */}
          <div>
            <p className="text-white font-bold text-lg mb-1" style={{ fontFamily: "'Outfit', sans-serif" }}>
              555 West 7th Avenue
            </p>
            <p className="text-white/50 text-sm mb-3">Penthouse · Fairview, Vancouver BC</p>
            <p className="text-xs leading-relaxed">
              Listing presented by{" "}
              <span className="text-white font-semibold">{listing.agent.name}, {listing.agent.title}</span>
              <br />
              <a href={listing.agent.website} className="text-[oklch(0.74_0.09_78)] hover:underline" target="_blank" rel="noopener noreferrer">
                {listing.agent.brokerage}
              </a>
            </p>
          </div>

          {/* Quick links */}
          <div>
            <p className="text-white text-xs font-bold uppercase tracking-wider mb-3">Quick Links</p>
            <ul className="space-y-1.5 text-xs">
              {[
                { label: "Photo Gallery", href: "#gallery" },
                { label: "FIFA 2026 Opportunity", href: "#fifa" },
                { label: "Book a Stay", href: "#booking" },
                { label: "Property Details", href: "#details" },
                { label: "Contact Agent", href: "#contact" },
                { label: "Owner STR Report", href: "#owner" },
              ].map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      document.querySelector(link.href)?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="hover:text-white transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* FIFA note */}
          <div>
            <p className="text-white text-xs font-bold uppercase tracking-wider mb-3">⚽ FIFA World Cup 2026</p>
            <p className="text-xs leading-relaxed mb-2">
              Vancouver is a host city for FIFA World Cup 2026. BC Place Stadium hosts 7 matches between June 12 and July 7, 2026.
            </p>
            <p className="text-xs leading-relaxed">
              This property is available for the full tournament window. Contact the agent for FIFA-specific pricing and availability.
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-white/10 pt-6 space-y-3">
          {/* Trademark notices */}
          <p className="text-[10px] leading-relaxed text-white/40">
            The trademarks MLS®, Multiple Listing Service®, and the associated logos are owned by The Canadian Real Estate Association (CREA) and identify the quality of services provided by real estate professionals who are members of CREA. The trademark REALTOR® is controlled by CREA and identifies real estate professionals who are members of CREA.
          </p>
          <p className="text-[10px] leading-relaxed text-white/40">
            <strong className="text-white/60">Important Disclaimer:</strong> Please verify all details with the listing REALTOR® before making any decisions. All figures, including FIFA revenue projections, are estimates presented as ranges and are not guaranteed. Actual results depend on pricing, occupancy, booking timing, and platform and tax treatment. This listing is for informational purposes and is not legal, tax, or financial advice. Short-term rental operation is subject to confirming a current City of Vancouver business licence, a valid provincial registration, strata approval, and the owner's principal residence status.
          </p>
          <p className="text-[10px] text-white/30">
            © {year} {listing.agent.name}, {listing.agent.title} · {listing.agent.brokerage} · All rights reserved.
            This website is a static frontend with no backend data storage. Source code available on GitHub.
          </p>
        </div>
      </div>
    </footer>
  );
}
