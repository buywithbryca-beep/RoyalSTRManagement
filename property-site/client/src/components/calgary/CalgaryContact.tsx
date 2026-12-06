/**
 * CalgaryContact — Agent/host contact card + inquiry form
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * RoyalSTR branding, mailto fallback, no dashes or hyphens
 */
import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, MessageSquare, Star } from "lucide-react";
import { calgaryListing } from "@/lib/calgaryData";

export default function CalgaryContact() {
  const [form, setForm] = useState({ name: "", email: "", dates: "", message: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Inquiry: ${calgaryListing.title} at ${calgaryListing.address}`);
    const body = encodeURIComponent(
      `Name: ${form.name}\nEmail: ${form.email}\nDates: ${form.dates}\n\nMessage:\n${form.message}`
    );
    window.location.href = `mailto:calgaryexperts.ca@gmail.com?subject=${subject}&body=${body}`;
  };

  return (
    <section
      id="contact"
      className="py-16 sm:py-24"
      style={{ background: "oklch(0.14 0.01 55)" }}
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10">
        {/* Header */}
        <div className="mb-12">
          <p
            className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-2"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Get in Touch
          </p>
          <h2
            className="text-[oklch(0.98_0.005_80)] font-extrabold leading-tight"
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "clamp(1.8rem, 4vw, 3rem)",
              letterSpacing: "-0.02em",
            }}
          >
            Ready to Book Your Stay?
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Host card */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            {/* RoyalSTR brand card */}
            <div
              className="p-8 rounded-sm mb-6"
              style={{
                background: "oklch(0.20 0.01 55)",
                border: "1px solid oklch(0.30 0.01 55)",
              }}
            >
              <div className="flex items-start gap-4 mb-6">
                <div
                  className="w-16 h-16 rounded-sm flex items-center justify-center flex-shrink-0"
                  style={{ background: "oklch(0.60 0.12 42)" }}
                >
                  <span
                    className="text-white font-extrabold text-xl"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    R
                  </span>
                </div>
                <div>
                  <h3
                    className="text-[oklch(0.98_0.005_80)] font-extrabold text-xl"
                    style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
                  >
                    RoyalSTR
                  </h3>
                  <p
                    className="text-[oklch(0.65_0.01_60)] text-sm mt-0.5"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    Premium Short Term Rental Management
                  </p>
                  <div className="flex items-center gap-1 mt-1.5">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-[oklch(0.60_0.12_42)] text-[oklch(0.60_0.12_42)]" />
                    ))}
                    <span className="text-[oklch(0.65_0.01_60)] text-xs ml-1" style={{ fontFamily: "'Outfit', sans-serif" }}>
                      New Listing
                    </span>
                  </div>
                </div>
              </div>

              <p
                className="text-[oklch(0.75_0.008_60)] text-sm leading-relaxed mb-6"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                At RoyalSTR, we believe great hospitality is in the details. From professionally maintained properties to streamlined self check in and responsive guest support, our goal is to provide a premium stay experience from booking to checkout.
              </p>

              <div className="space-y-3">
                <a
                  href={calgaryListing.airbnbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-sm text-[oklch(0.75_0.008_60)] hover:text-[oklch(0.60_0.12_42)] transition-colors"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  <MessageSquare className="w-4 h-4 text-[oklch(0.60_0.12_42)] flex-shrink-0" />
                  Message on Airbnb
                </a>
                <a
                  href="mailto:calgaryexperts.ca@gmail.com"
                  className="flex items-center gap-3 text-sm text-[oklch(0.75_0.008_60)] hover:text-[oklch(0.60_0.12_42)] transition-colors"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  <Mail className="w-4 h-4 text-[oklch(0.60_0.12_42)] flex-shrink-0" />
                  calgaryexperts.ca@gmail.com
                </a>
              </div>
            </div>

            {/* Quick facts */}
            <div
              className="p-6 rounded-sm"
              style={{
                background: "oklch(0.20 0.01 55)",
                border: "1px solid oklch(0.30 0.01 55)",
              }}
            >
              <p
                className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.2em] mb-4"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Booking Details
              </p>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "Check In", value: "After 4:00 PM" },
                  { label: "Check Out", value: "Before 11:00 AM" },
                  { label: "Max Guests", value: "3" },
                  { label: "Self Check In", value: "Via Lockbox" },
                ].map((item) => (
                  <div key={item.label}>
                    <p
                      className="text-[oklch(0.50_0.01_60)] text-[10px] uppercase tracking-wider mb-0.5"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {item.label}
                    </p>
                    <p
                      className="text-[oklch(0.92_0.005_80)] font-semibold text-sm"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Inquiry form */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <form
              onSubmit={handleSubmit}
              className="p-8 rounded-sm"
              style={{
                background: "oklch(0.20 0.01 55)",
                border: "1px solid oklch(0.30 0.01 55)",
              }}
            >
              <p
                className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.2em] mb-6"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Send an Inquiry
              </p>

              <div className="space-y-4">
                {[
                  { id: "name", label: "Your Name", type: "text", placeholder: "Full name", key: "name" as const },
                  { id: "email", label: "Email Address", type: "email", placeholder: "your@email.com", key: "email" as const },
                  { id: "dates", label: "Preferred Dates", type: "text", placeholder: "e.g. July 10 to July 17", key: "dates" as const },
                ].map((field) => (
                  <div key={field.id}>
                    <label
                      htmlFor={field.id}
                      className="block text-[oklch(0.65_0.01_60)] text-xs font-semibold uppercase tracking-wider mb-1.5"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {field.label}
                    </label>
                    <input
                      id={field.id}
                      type={field.type}
                      placeholder={field.placeholder}
                      value={form[field.key]}
                      onChange={(e) => setForm((f) => ({ ...f, [field.key]: e.target.value }))}
                      className="w-full px-4 py-3 rounded text-sm text-[oklch(0.92_0.005_80)] placeholder-[oklch(0.40_0.01_55)] outline-none focus:ring-2 focus:ring-[oklch(0.60_0.12_42)]"
                      style={{
                        background: "oklch(0.16 0.008 55)",
                        border: "1px solid oklch(0.30 0.01 55)",
                        fontFamily: "'Outfit', sans-serif",
                      }}
                    />
                  </div>
                ))}

                <div>
                  <label
                    htmlFor="message"
                    className="block text-[oklch(0.65_0.01_60)] text-xs font-semibold uppercase tracking-wider mb-1.5"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    Message
                  </label>
                  <textarea
                    id="message"
                    rows={4}
                    placeholder="Tell us about your stay..."
                    value={form.message}
                    onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                    className="w-full px-4 py-3 rounded text-sm text-[oklch(0.92_0.005_80)] placeholder-[oklch(0.40_0.01_55)] outline-none focus:ring-2 focus:ring-[oklch(0.60_0.12_42)] resize-none"
                    style={{
                      background: "oklch(0.16 0.008 55)",
                      border: "1px solid oklch(0.30 0.01 55)",
                      fontFamily: "'Outfit', sans-serif",
                    }}
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 font-bold text-sm rounded transition-all duration-200 hover:opacity-90 active:scale-[0.98]"
                  style={{
                    background: "oklch(0.60 0.12 42)",
                    color: "white",
                    fontFamily: "'Outfit', sans-serif",
                    letterSpacing: "0.04em",
                  }}
                >
                  Send Inquiry
                </button>

                <p
                  className="text-[oklch(0.40_0.01_55)] text-xs text-center"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  Or book directly on{" "}
                  <a
                    href={calgaryListing.airbnbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[oklch(0.60_0.12_42)] underline"
                  >
                    Airbnb
                  </a>
                </p>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
