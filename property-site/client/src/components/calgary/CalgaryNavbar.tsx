/**
 * CalgaryNavbar — Top navigation for the Calgary Currie listing
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * No dashes or hyphens in visible text
 */
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { KeyRound, Menu, X } from "lucide-react";
import { calgaryListing } from "@/lib/calgaryData";

const navLinks = [
  { label: "The Space", href: "#details" },
  { label: "Gallery", href: "#gallery" },
  { label: "Neighbourhood Guide", href: "/calgary-currie/neighbourhood" },
  { label: "Location", href: "#location" },
  { label: "Contact", href: "#contact" },
];

export default function CalgaryNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  useEffect(() => {
    const accessCode = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("access");
    if (!accessCode) return;
    sessionStorage.setItem("currie-guest-guide-code", accessCode.replace(/[^a-zA-Z0-9]/g, ""));
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }, []);

  return (
    <nav
      className="fixed top-[42px] left-0 right-0 z-40 transition-all duration-300"
      style={{
        background: scrolled ? "oklch(0.98 0.005 80 / 0.96)" : "transparent",
        backdropFilter: scrolled ? "blur(12px)" : "none",
        borderBottom: scrolled ? "1px solid oklch(0.88 0.015 70)" : "none",
        boxShadow: scrolled ? "0 1px 20px rgba(0,0,0,0.06)" : "none",
      }}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10 h-16 flex items-center justify-between">
        {/* Brand */}
        <a href="/calgary-currie" className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-sm flex items-center justify-center"
            style={{ background: "#B55432" }}
          >
            <span
              className="text-white font-extrabold text-base"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              R
            </span>
          </div>
          <div>
            <p
              className={`font-extrabold text-base leading-none transition-colors ${scrolled ? "text-[oklch(0.18_0.008_60)]" : "text-white"}`}
              style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
            >
              RoyalSTR
            </p>
            <p
              className={`text-[9px] uppercase tracking-widest transition-colors ${scrolled ? "text-[oklch(0.50_0.01_60)]" : "text-white/60"}`}
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              {calgaryListing.neighbourhood}
            </p>
          </div>
        </a>

        {/* Desktop links */}
        <div className="hidden lg:flex items-center gap-6">
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className={`text-sm font-semibold transition-colors hover:text-[#B55432] ${
                scrolled ? "text-[oklch(0.35_0.008_60)]" : "text-white/80"
              }`}
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              {link.label}
            </a>
          ))}
          <a
            href="/currie-guest-guide"
            className="inline-flex items-center gap-2 bg-[#B55432] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#963C21] active:scale-[0.97]"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Guest Sign In
          </a>
          <a
            href={calgaryListing.airbnbUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`border px-5 py-2 text-sm font-bold transition-all duration-200 active:scale-[0.97] ${
              scrolled ? "border-[#211D1A]/25 text-[#211D1A] hover:bg-[#211D1A] hover:text-white" : "border-white/45 bg-black/15 text-white hover:bg-white/12"
            }`}
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Book on Airbnb
          </a>
        </div>

        <div className="flex items-center gap-3 lg:hidden">
          <a
            href="/currie-guest-guide"
            className="inline-flex items-center gap-1.5 bg-[#B55432] px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#963C21] active:scale-[0.97]"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            <KeyRound className="h-3.5 w-3.5" /> Guest Sign In
          </a>
          <button
            className={`transition-colors ${scrolled ? "text-[oklch(0.18_0.008_60)]" : "text-white"}`}
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="lg:hidden px-6 pb-6 pt-2"
          style={{ background: "oklch(0.98 0.005 80)" }}
        >
          <div className="flex flex-col gap-4">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="text-[oklch(0.35_0.008_60)] font-semibold text-sm hover:text-[#B55432] transition-colors"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {link.label}
              </a>
            ))}
            <a
              href="/currie-guest-guide"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 bg-[#B55432] px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#963C21]"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              <KeyRound className="h-4 w-4" />
              Guest Sign In
            </a>
            <a
              href={calgaryListing.airbnbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-[#211D1A]/25 px-5 py-3 text-center text-sm font-bold text-[#211D1A] transition-colors hover:bg-[#211D1A] hover:text-white"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              Book on Airbnb
            </a>
          </div>
        </motion.div>
      )}
    </nav>
  );
}
