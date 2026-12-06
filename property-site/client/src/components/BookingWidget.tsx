/**
 * BookingWidget — June & July 2026 stay request calendar
 * Design: Ivory & Deep Teal · FIFA match days highlighted in gold
 * Backend: mailto fallback (no backend required for static site)
 */
import { motion } from "framer-motion";
import { useState } from "react";
import { fifaMatchDays } from "@/lib/listingData";
import { Calendar, Users, Mail, CheckCircle } from "lucide-react";

type CalDay = { date: string; day: number; isMatch: boolean; isCanada: boolean; isPast: boolean };

function buildCalendar(year: number, month: number): CalDay[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: CalDay[] = [];

  // Padding
  for (let i = 0; i < firstDay; i++) {
    days.push({ date: "", day: 0, isMatch: false, isCanada: false, isPast: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dateObj = new Date(year, month, d);
    const isMatch = fifaMatchDays.includes(dateStr);
    const isCanada = dateStr === "2026-06-18" || dateStr === "2026-06-24";
    const isPast = dateObj < today;
    days.push({ date: dateStr, day: d, isMatch, isCanada, isPast });
  }
  return days;
}

const MONTHS = [
  { year: 2026, month: 5, label: "June 2026" },
  { year: 2026, month: 6, label: "July 2026" },
];
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function BookingWidget() {
  const [checkIn, setCheckIn] = useState<string>("");
  const [checkOut, setCheckOut] = useState<string>("");
  const [guests, setGuests] = useState(2);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleDayClick = (date: string, isPast: boolean) => {
    if (!date || isPast) return;
    if (!checkIn || (checkIn && checkOut)) {
      setCheckIn(date);
      setCheckOut("");
    } else {
      if (date <= checkIn) {
        setCheckIn(date);
        setCheckOut("");
      } else {
        setCheckOut(date);
      }
    }
  };

  const isInRange = (date: string) => {
    if (!checkIn || !checkOut || !date) return false;
    return date > checkIn && date < checkOut;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Stay Request: 555 West 7th Ave, ${checkIn} to ${checkOut}`);
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\nCheck-in: ${checkIn}\nCheck-out: ${checkOut}\nGuests: ${guests}\n\nMessage:\n${message}\n\n---\nSent from 555w7th.ca stay request form`
    );
    window.location.href = `mailto:buywithbry.ca@gmail.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  return (
    <section id="booking" className="py-20 bg-[oklch(0.97_0.008_85)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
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
            Request a Stay
          </h2>
          <p className="text-[oklch(0.52_0.015_60)] text-base">
            Available for June and July 2026. FIFA match days are highlighted. Book early for peak dates.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-10">
          {/* Calendar */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            {/* Legend */}
            <div className="flex flex-wrap gap-4 mb-5 text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[oklch(0.74_0.09_78)]" /> FIFA Match Day
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-red-500" /> 🍁 Canada Game
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[oklch(0.32_0.07_200)]" /> Selected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[oklch(0.88_0.04_200)]" /> In Range
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              {MONTHS.map(({ year, month, label }) => {
                const days = buildCalendar(year, month);
                return (
                  <div key={label} className="bg-white rounded border border-[oklch(0.88_0.01_80)] p-4 shadow-sm">
                    <h3 className="text-sm font-bold text-[oklch(0.32_0.07_200)] mb-3 text-center tracking-wide">
                      {label}
                    </h3>
                    <div className="grid grid-cols-7 gap-0.5 mb-1">
                      {DAY_LABELS.map((d) => (
                        <div key={d} className="text-center text-[10px] font-bold text-[oklch(0.52_0.015_60)] py-1">
                          {d}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-0.5">
                      {days.map((day, idx) => {
                        if (!day.date) return <div key={idx} />;
                        const isSelected = day.date === checkIn || day.date === checkOut;
                        const inRange = isInRange(day.date);
                        return (
                          <button
                            key={day.date}
                            disabled={day.isPast}
                            onClick={() => handleDayClick(day.date, day.isPast)}
                            className={`
                              relative text-xs font-semibold rounded py-1.5 transition-all duration-150
                              ${day.isPast ? "text-[oklch(0.75_0.005_80)] cursor-not-allowed" : "cursor-pointer"}
                              ${isSelected ? "bg-[oklch(0.32_0.07_200)] text-white" : ""}
                              ${inRange ? "bg-[oklch(0.88_0.04_200)] text-[oklch(0.32_0.07_200)]" : ""}
                              ${day.isCanada && !isSelected && !inRange ? "bg-red-100 text-red-700 font-bold" : ""}
                              ${day.isMatch && !day.isCanada && !isSelected && !inRange ? "bg-[oklch(0.74_0.09_78)]/20 text-[oklch(0.52_0.04_78)] font-bold" : ""}
                              ${!isSelected && !inRange && !day.isMatch && !day.isPast ? "hover:bg-[oklch(0.88_0.04_200)] text-[oklch(0.18_0.01_60)]" : ""}
                            `}
                          >
                            {day.day}
                            {day.isCanada && (
                              <span className="absolute top-0 right-0 text-[6px] leading-none">🍁</span>
                            )}
                            {day.isMatch && !day.isCanada && (
                              <span className="absolute top-0 right-0 text-[6px] leading-none">⚽</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected range display */}
            {(checkIn || checkOut) && (
              <div className="mt-4 p-3 bg-[oklch(0.88_0.04_200)] rounded border border-[oklch(0.32_0.07_200)]/30 text-sm">
                <div className="flex gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[oklch(0.32_0.07_200)]">Check-in</span>
                    <p className="font-semibold text-[oklch(0.18_0.01_60)]">{checkIn || "Select"}</p>
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[oklch(0.32_0.07_200)]">Check-out</span>
                    <p className="font-semibold text-[oklch(0.18_0.01_60)]">{checkOut || "Select"}</p>
                  </div>
                  {checkIn && checkOut && (
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[oklch(0.32_0.07_200)]">Nights</span>
                      <p className="font-semibold text-[oklch(0.18_0.01_60)]">
                        {Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>

          {/* Request form */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            {submitted ? (
              <div className="flex flex-col items-center justify-center h-full gap-4 py-12 text-center">
                <CheckCircle className="w-12 h-12 text-[oklch(0.32_0.07_200)]" />
                <h3 className="text-xl font-bold text-[oklch(0.18_0.01_60)]">Request Sent!</h3>
                <p className="text-[oklch(0.52_0.015_60)] max-w-xs">
                  Your stay request has been submitted. Bryan will be in touch shortly to confirm availability and pricing.
                </p>
                <button
                  onClick={() => { setSubmitted(false); setCheckIn(""); setCheckOut(""); }}
                  className="text-sm text-[oklch(0.32_0.07_200)] underline"
                >
                  Submit another request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="bg-white rounded border border-[oklch(0.88_0.01_80)] p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-bold text-[oklch(0.18_0.01_60)] mb-2">Stay Request Details</h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">
                      Check-in
                    </label>
                    <input
                      type="text"
                      readOnly
                      placeholder="Select on calendar"
                      value={checkIn}
                      className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm bg-[oklch(0.97_0.008_85)] text-[oklch(0.18_0.01_60)] cursor-pointer"
                      onClick={() => document.querySelector("#booking")?.scrollIntoView({ behavior: "smooth" })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">
                      Check-out
                    </label>
                    <input
                      type="text"
                      readOnly
                      placeholder="Select on calendar"
                      value={checkOut}
                      className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm bg-[oklch(0.97_0.008_85)] text-[oklch(0.18_0.01_60)] cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">
                    <Users className="inline w-3 h-3 mr-1" />Guests
                  </label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm text-[oklch(0.18_0.01_60)]"
                  >
                    {[1,2,3,4,5,6,7,8].map((n) => (
                      <option key={n} value={n}>{n} guest{n > 1 ? "s" : ""}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm text-[oklch(0.18_0.01_60)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">
                    <Mail className="inline w-3 h-3 mr-1" />Email *
                  </label>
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
                  <label className="block text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)] mb-1">
                    Message / Questions
                  </label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={3}
                    placeholder="Tell us about your group, any special requests, or questions about the FIFA window..."
                    className="w-full border border-[oklch(0.88_0.01_80)] rounded px-3 py-2 text-sm text-[oklch(0.18_0.01_60)] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[oklch(0.32_0.07_200)] hover:bg-[oklch(0.42_0.07_200)] text-white font-semibold py-3 rounded transition-all duration-200 text-sm flex items-center justify-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  Send Stay Request
                </button>

                <p className="text-[10px] text-[oklch(0.52_0.015_60)] text-center">
                  This opens your email client. No data is stored on this site. Bryan will respond within 24 hours.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
