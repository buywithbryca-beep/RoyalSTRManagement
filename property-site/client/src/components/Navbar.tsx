/**
 * Navbar — transparent on hero, solid on scroll
 * Design: Ivory & Deep Teal palette
 * Owner access removed from public nav — gated at /owner-report
 */
import { useEffect, useState } from "react";
import { Link } from "wouter";

const navLinks = [
  { label: "Gallery", href: "#gallery" },
  { label: "FIFA 2026", href: "#fifa" },
  { label: "Book a Stay", href: "#booking" },
  { label: "Details", href: "#details" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleAnchor = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith("#")) {
      e.preventDefault();
      const el = document.querySelector(href);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      setMenuOpen(false);
    }
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        scrolled
          ? "bg-white/95 backdrop-blur-md shadow-sm border-b border-[oklch(0.88_0.01_80)]"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo / Address */}
        <Link href="/" className="flex flex-col leading-tight">
          <span
            className={`font-bold text-base tracking-tight transition-colors ${
              scrolled ? "text-[oklch(0.32_0.07_200)]" : "text-white"
            }`}
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Penthouse
          </span>
          <span
            className={`text-xs font-medium transition-colors ${
              scrolled ? "text-[oklch(0.52_0.015_60)]" : "text-white/70"
            }`}
          >
            555 West 7th · Fairview, Vancouver
          </span>
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleAnchor(e, link.href)}
              className={`text-sm font-medium transition-colors hover:text-[oklch(0.74_0.09_78)] ${
                scrolled ? "text-[oklch(0.32_0.07_200)]" : "text-white/90"
              }`}
            >
              {link.label}
            </a>
          ))}
        </div>

        {/* Mobile hamburger */}
        <button
          className={`md:hidden flex flex-col gap-1.5 p-2 ${scrolled ? "" : "text-white"}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          <span className={`block w-5 h-0.5 transition-all ${scrolled ? "bg-[oklch(0.32_0.07_200)]" : "bg-white"} ${menuOpen ? "rotate-45 translate-y-2" : ""}`} />
          <span className={`block w-5 h-0.5 transition-all ${scrolled ? "bg-[oklch(0.32_0.07_200)]" : "bg-white"} ${menuOpen ? "opacity-0" : ""}`} />
          <span className={`block w-5 h-0.5 transition-all ${scrolled ? "bg-[oklch(0.32_0.07_200)]" : "bg-white"} ${menuOpen ? "-rotate-45 -translate-y-2" : ""}`} />
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-white border-t border-[oklch(0.88_0.01_80)] px-4 py-4 flex flex-col gap-3">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleAnchor(e, link.href)}
              className="text-sm font-medium text-[oklch(0.32_0.07_200)] hover:text-[oklch(0.74_0.09_78)] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </div>
      )}
    </nav>
  );
}
