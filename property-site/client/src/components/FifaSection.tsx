/**
 * FifaSection — FIFA World Cup 2026 excitement section
 * Design: Dark teal panel with gold accents, trophy motif, match calendar
 * Public version: NO revenue, payout, or nightly rate numbers shown
 * Those figures are reserved for the owner-only proposal at /owner-report
 */
import { motion } from "framer-motion";
import { MapPin, Calendar, Users, Star } from "lucide-react";

export default function FifaSection() {
  return (
    <section id="fifa" className="py-20 teal-panel overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-12 text-center"
        >
          {/* Trophy icon */}
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-[oklch(0.74_0.09_78)]/20 border-2 border-[oklch(0.74_0.09_78)] flex items-center justify-center">
              <svg className="w-9 h-9" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M16 2L18.5 9H26L20 13.5L22.5 20.5L16 16L9.5 20.5L12 13.5L6 9H13.5L16 2Z" fill="oklch(0.74 0.09 78)" />
                <rect x="12" y="22" width="8" height="2.5" rx="1" fill="oklch(0.74 0.09 78)" />
                <rect x="10" y="24.5" width="12" height="2" rx="1" fill="oklch(0.74 0.09 78)" />
                <rect x="13" y="26.5" width="6" height="2.5" rx="1" fill="oklch(0.74 0.09 78)" />
              </svg>
            </div>
          </div>

          <div className="inline-block bg-[oklch(0.74_0.09_78)] text-[oklch(0.18_0.01_60)] text-xs font-bold uppercase tracking-[0.2em] px-4 py-1.5 rounded mb-4">
            FIFA World Cup 2026 · Vancouver Host City
          </div>
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white mb-3"
            style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.03em" }}
          >
            A Once in a Generation<br />
            <span className="text-[oklch(0.74_0.09_78)]">World Cup Experience</span>
          </h2>
          <p
            className="text-lg text-white/70 max-w-2xl mx-auto"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            Vancouver hosts 7 matches at BC Place between June 12 and July 7, including both of Canada's group games. This penthouse is 12 minutes from the stadium on foot.
          </p>
        </motion.div>

        {/* Feature highlights — no numbers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
          {[
            { icon: <MapPin className="w-5 h-5" />, label: "Walk to Stadium", value: "12 Minutes", sub: "BC Place · on foot", highlight: true },
            { icon: <Calendar className="w-5 h-5" />, label: "Event Window", value: "Jun 12 to Jul 7", sub: "26 nights of World Cup", highlight: false },
            { icon: <Star className="w-5 h-5" />, label: "Canada Matches", value: "2 Group Games", sub: "June 18 and June 24", highlight: false },
            { icon: <Users className="w-5 h-5" />, label: "Sleeps", value: "Up to 8 Guests", sub: "Whole floor penthouse", highlight: false },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className={`rounded-lg p-5 border ${
                stat.highlight
                  ? "bg-[oklch(0.74_0.09_78)] border-[oklch(0.74_0.09_78)] shadow-[4px_4px_0_rgba(0,0,0,0.3)]"
                  : "bg-white/8 border-white/15"
              }`}
            >
              <div className={`flex items-center gap-2 mb-2 ${stat.highlight ? "text-[oklch(0.18_0.01_60)]" : "text-white/60"}`}>
                {stat.icon}
                <span className="text-xs font-bold uppercase tracking-wider">{stat.label}</span>
              </div>
              <p
                className={`text-xl font-extrabold mb-1 ${stat.highlight ? "text-[oklch(0.18_0.01_60)]" : "text-white"}`}
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {stat.value}
              </p>
              <p className={`text-xs ${stat.highlight ? "text-[oklch(0.28_0.01_60)]" : "text-white/50"}`}>{stat.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* Match schedule */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="bg-white/8 border border-white/15 rounded-lg p-6"
        >
          <h3 className="text-sm font-bold uppercase tracking-[0.15em] text-white/60 mb-5">
            ⚽ Vancouver Match Schedule · BC Place
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { date: "June 12", label: "Tournament Opener", canada: false },
              { date: "June 18", label: "Canada Group Game", canada: true },
              { date: "June 24", label: "Canada Group Game", canada: true },
              { date: "July 2", label: "Knockout Round", canada: false },
              { date: "July 7", label: "Knockout Round", canada: false },
            ].map((match) => (
              <div
                key={match.date}
                className={`rounded p-3 text-center border ${
                  match.canada
                    ? "bg-red-900/40 border-red-400/50"
                    : "bg-white/5 border-white/10"
                }`}
              >
                <p
                  className={`font-extrabold text-lg ${match.canada ? "text-red-300" : "text-white"}`}
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  {match.date}
                </p>
                <p className="text-xs text-white/50 mt-0.5">{match.label}</p>
                {match.canada && (
                  <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-wider bg-red-600 text-white px-1.5 py-0.5 rounded">
                    🍁 Canada
                  </span>
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-white/40 mt-4">
            BC Place Stadium · 12 minute walk from 555 West 7th Avenue
          </p>
        </motion.div>

        {/* Canada Team Photos */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {/* Men's team */}
          <div className="relative rounded-xl overflow-hidden group" style={{ minHeight: "260px" }}>
            <img
              src="/manus-storage/canada_men_team_aace2095.jpeg"
              alt="Canada Men's National Soccer Team — FIFA World Cup 2026"
              className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
              style={{ minHeight: "260px" }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[9px] font-bold uppercase tracking-wider bg-red-600 text-white px-2 py-0.5 rounded">🍁 CanMNT</span>
              </div>
              <p className="text-white font-bold text-base" style={{ fontFamily: "'Outfit', sans-serif" }}>Canada Men's National Team</p>
              <p className="text-white/60 text-sm">FIFA World Cup 2026 · Les Rouges</p>
            </div>
          </div>

          {/* Women's team */}
          <div className="relative rounded-xl overflow-hidden group" style={{ minHeight: "260px" }}>
            <img
              src="/manus-storage/canada_women_team_ffc55f0c.jpg"
              alt="Canada Women's National Soccer Team — Olympic Gold Medallists"
              className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
              style={{ minHeight: "260px" }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[9px] font-bold uppercase tracking-wider bg-red-600 text-white px-2 py-0.5 rounded">🍁 CanWNT</span>
                <span className="text-[9px] font-bold uppercase tracking-wider bg-[oklch(0.74_0.09_78)] text-[oklch(0.18_0.01_60)] px-2 py-0.5 rounded">Olympic Gold 2021</span>
              </div>
              <p className="text-white font-bold text-base" style={{ fontFamily: "'Outfit', sans-serif" }}>Canada Women's National Team</p>
              <p className="text-white/60 text-sm">Tokyo 2020 Gold Medallists</p>
            </div>
          </div>
        </motion.div>

      </div>
    </section>
  );
}
