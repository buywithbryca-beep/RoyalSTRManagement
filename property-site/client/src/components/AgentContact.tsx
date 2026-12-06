/**
 * AgentContact — agent card + contact form with mailto fallback
 * Design: Ivory & Deep Teal · photo-frame agent card
 */
import { motion } from "framer-motion";
import { listing } from "@/lib/listingData";
import { Mail, Globe, Phone, Send, User } from "lucide-react";
import { useState } from "react";

export default function AgentContact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent("Inquiry: 555 West 7th Avenue Penthouse");
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\n\nMessage:\n${msg}\n\n---\nSent from 555w7th listing page`
    );
    window.location.href = `mailto:${listing.agent.email}?subject=${subject}&body=${body}`;
    setSent(true);
  };

  return (
    <section id="contact" className="py-20 bg-[oklch(0.97_0.008_85)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-10"
        >
          <div className="w-12 h-0.5 bg-[oklch(0.74_0.09_78)] mb-4" />
          <h2
            className="text-3xl sm:text-4xl font-extrabold text-[oklch(0.18_0.01_60)] mb-2"
            style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
          >
            Contact the Agent
          </h2>
          <p className="text-[oklch(0.52_0.015_60)]">
            Questions about the listing, pricing, or the FIFA hosting opportunity? Reach out directly.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-10">
          {/* Agent card */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <div className="bg-white rounded border border-[oklch(0.88_0.01_80)] shadow-sm overflow-hidden">
              {/* Teal header */}
              <div className="bg-[oklch(0.32_0.07_200)] p-6 flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center">
                  <User className="w-8 h-8 text-white/70" />
                </div>
                <div>
                  <p className="text-white font-bold text-lg">{listing.agent.name}</p>
                  <p className="text-white/70 text-sm">{listing.agent.title}</p>
                  <p className="text-[oklch(0.74_0.09_78)] text-xs font-semibold mt-0.5">{listing.agent.brokerage}</p>
                </div>
              </div>

              {/* Details */}
              <div className="p-6 space-y-4">
                <p className="text-sm text-[oklch(0.28_0.01_60)] leading-relaxed">{listing.agent.bio}</p>

                <div className="space-y-2 pt-2 border-t border-[oklch(0.88_0.01_80)]">
                  <a
                    href={`mailto:${listing.agent.email}`}
                    className="flex items-center gap-3 text-sm text-[oklch(0.32_0.07_200)] hover:text-[oklch(0.42_0.07_200)] transition-colors"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    {listing.agent.email}
                  </a>
                  <a
                    href={listing.agent.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-[oklch(0.32_0.07_200)] hover:text-[oklch(0.42_0.07_200)] transition-colors"
                  >
                    <Globe className="w-4 h-4 shrink-0" />
                    {listing.agent.brokerage}
                  </a>
                  <div className="flex items-center gap-3 text-sm text-[oklch(0.52_0.015_60)]">
                    <Phone className="w-4 h-4 shrink-0" />
                    {listing.agent.phone}
                  </div>
                </div>

                {/* FIFA CTA */}
                <div className="mt-4 p-3 bg-[oklch(0.74_0.09_78)]/10 border border-[oklch(0.74_0.09_78)]/30 rounded">
                  <p className="text-xs font-bold text-[oklch(0.52_0.04_78)] mb-1">⚽ FIFA World Cup 2026 Specialist</p>
                  <p className="text-xs text-[oklch(0.52_0.015_60)]">
                    Bryan specializes in short term rental management for the FIFA tournament window. Ask about the full co-host package.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Contact form */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            {sent ? (
              <div className="flex flex-col items-center justify-center h-full gap-4 py-12 text-center bg-white rounded border border-[oklch(0.88_0.01_80)] p-8">
                <Send className="w-10 h-10 text-[oklch(0.32_0.07_200)]" />
                <h3 className="text-xl font-bold text-[oklch(0.18_0.01_60)]">Message Sent!</h3>
                <p className="text-[oklch(0.52_0.015_60)] max-w-xs text-sm">
                  Your inquiry has been sent to Bryan. He will respond within 24 hours.
                </p>
                <button onClick={() => setSent(false)} className="text-sm text-[oklch(0.32_0.07_200)] underline">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="bg-white rounded border border-[oklch(0.88_0.01_80)] shadow-sm p-6 space-y-4">
                <h3 className="text-lg font-bold text-[oklch(0.18_0.01_60)]">Send a Message</h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm text-[oklch(0.18_0.01_60)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">Phone</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Optional"
                      className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm text-[oklch(0.18_0.01_60)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm text-[oklch(0.18_0.01_60)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">Message *</label>
                  <textarea
                    required
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                    rows={5}
                    placeholder="I'm interested in 555 West 7th Avenue..."
                    className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm text-[oklch(0.18_0.01_60)] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[oklch(0.32_0.07_200)] hover:bg-[oklch(0.42_0.07_200)] text-white font-semibold py-3 rounded transition-all duration-200 text-sm flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Send Inquiry
                </button>

                <p className="text-[10px] text-[oklch(0.52_0.015_60)] text-center">
                  Opens your email client. No data is stored on this website.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
