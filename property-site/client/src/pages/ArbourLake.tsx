import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Bath,
  BedDouble,
  CalendarDays,
  Check,
  ChevronDown,
  CircleParking,
  House,
  LandPlot,
  MapPin,
  Mountain,
  Send,
  TrainFront,
  Trees,
  Trophy,
  UsersRound,
  Waves,
} from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { useRouteMetadata } from "@/hooks/useRouteMetadata";

const image = (name: string) => `/manus-storage/${name}`;

const photos = {
  hero: image("arbour-lake-hero_ca39e9a5.webp"),
  living: image("arbour-lake-living-room_e5de0f47.webp"),
  mountains: "/manus-storage/mountains_09bc7f3f.jpg",
  exterior: image("arbour-lake-exterior_ff821718.webp"),
  pickleball: image("arbour-lake-pickleball_eeb0dd78.webp"),
  deck: image("arbour-lake-deck_2513cf6f.webp"),
  kitchen: image("arbour-lake-kitchen_52113720.webp"),
  waterfront: image("arbour-lake-community-waterfront_426644b2.webp"),
  club: image("arbour-lake-community-club_108f8202.webp"),
  entry: image("arbour-lake-community-entry_92a2242c.webp"),
};

const metadata = {
  title: "Arbour Lake Calgary Stay | Private Pickleball Court",
  description:
    "A five bedroom Calgary basecamp in Arbour Lake with a private pickleball court, two living setups, and room for groups to settle in.",
  url: "https://premiumstays.vip/arbour-lake",
  ogTitle: "Arbour Lake Calgary Stay | Private Pickleball Court",
  ogDescription:
    "A spacious five bedroom Northwest Calgary stay with a private pickleball court and room for groups to gather.",
  image: `https://premiumstays.vip${photos.hero}`,
  twitterTitle: "Arbour Lake Calgary Stay | RoyalSTR",
  twitterDescription:
    "A spacious Northwest Calgary basecamp with a private pickleball court and room for groups to gather.",
};

const propertyFacts = [
  { icon: BedDouble, label: "Bedrooms", value: "5 bedrooms" },
  { icon: Bath, label: "Bathrooms", value: "3.5 bathrooms" },
  { icon: House, label: "Living space", value: "Approx. 3,000 sq ft" },
  { icon: LandPlot, label: "Lot", value: "Approx. 7,450 sq ft" },
];

const heroFacts = [
  "5 Bedrooms",
  "3.5 Bathrooms",
  "Private Pickleball Court",
  "Approx. 3,000 sq ft Developed Living Space",
  "Approx. 7,450 sq ft Lot",
  "Walkout Lower Level",
  "Second Kitchen",
  "Arbour Lake Community",
];

const gallery = [
  { src: photos.exterior, alt: "Arbour Lake home exterior at dusk", className: "md:col-span-7" },
  { src: photos.living, alt: "Bright furnished living room", className: "md:col-span-5" },
  { src: photos.pickleball, alt: "Private outdoor pickleball court", className: "md:col-span-5" },
  { src: photos.deck, alt: "Outdoor deck with seating", className: "md:col-span-7" },
  { src: photos.kitchen, alt: "Updated kitchen and dining area", className: "md:col-span-6" },
  { src: photos.waterfront, alt: "Arbour Lake waterfront and beach", className: "md:col-span-6" },
];

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function NavLink({ label, target }: { label: string; target: string }) {
  return (
    <button
      type="button"
      onClick={() => scrollTo(target)}
      className="text-sm font-medium text-white/78 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      {label}
    </button>
  );
}

export default function ArbourLake() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [guests, setGuests] = useState("4");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useRouteMetadata(metadata);

  const requestStay = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const subject = encodeURIComponent("Stay Request: Arbour Lake, Calgary");
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\nGuests: ${guests}\nCheck in: ${checkIn || "To be confirmed"}\nCheck out: ${checkOut || "To be confirmed"}\n\nMessage:\n${message}`,
    );
    window.location.href = `mailto:buywithbry.ca@gmail.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#F4F0E9] text-[#173B42]">
      <section className="relative isolate min-h-[670px] overflow-hidden bg-[#0E303B] sm:min-h-[800px]">
        <img
          src={photos.hero}
          alt="Arbour Lake waterfront in Northwest Calgary"
          className="absolute inset-0 h-full w-full object-cover object-center"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,26,33,0.92)_0%,rgba(5,26,33,0.62)_43%,rgba(5,26,33,0.22)_78%,rgba(5,26,33,0.5)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-[#0A2630]/85 via-[#0A2630]/24 to-transparent" />

        <nav className="relative z-20 mx-auto flex max-w-[1440px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <button type="button" onClick={() => scrollTo("top")} className="text-left text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            <span className="block font-semibold tracking-[0.18em] text-white" style={{ fontFamily: "Outfit, sans-serif" }}>
              ROYALSTR
            </span>
            <span className="mt-1 block text-xs text-white/65">Arbour Lake · Northwest Calgary</span>
          </button>

          <div className="hidden items-center gap-7 md:flex">
            <NavLink label="The Home" target="home" />
            <NavLink label="Gallery" target="gallery" />
            <NavLink label="Arbour Lake" target="arbour-lake" />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -3, 0], boxShadow: ["0 8px 20px rgba(0,0,0,0.2)", "0 13px 28px rgba(122,214,188,0.38)", "0 8px 20px rgba(0,0,0,0.2)"] }}
              transition={shouldReduceMotion ? { duration: 0.35 } : { opacity: { duration: 0.35 }, y: { duration: 2.4, repeat: Infinity, ease: "easeInOut" }, boxShadow: { duration: 2.4, repeat: Infinity, ease: "easeInOut" } }}
            >
              <Link href="/investment-overview" className="arbour-investment-glow inline-flex items-center gap-2 rounded-full border border-[#D5F7E8] bg-[#BCE9D7] px-4 py-2 text-sm font-bold text-[#103B43] transition hover:bg-[#DCF8EC] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Investment Overview <ArrowUpRight className="h-3.5 w-3.5" /></Link>
            </motion.div>
            <button
              type="button"
              onClick={() => scrollTo("request")}
              className="rounded-full border border-white/35 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white hover:text-[#123A45] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Request a Stay
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-full border border-white/35 bg-black/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white backdrop-blur md:hidden"
            aria-expanded={menuOpen}
            aria-controls="arbour-mobile-menu"
          >
            Menu
          </button>
        </nav>

        {menuOpen && (
          <div id="arbour-mobile-menu" className="absolute right-5 top-[76px] z-30 w-60 rounded-2xl border border-white/15 bg-[#0C3340]/95 p-3 shadow-2xl backdrop-blur-md md:hidden">
            {[
              ["The Home", "home"],
              ["Gallery", "gallery"],
              ["Arbour Lake", "arbour-lake"],
              ["Investment Overview", "/investment-overview"],
              ["Request a Stay", "request"],
            ].map(([label, target]) => (
              <button
                type="button"
                key={target}
                onClick={() => {
                  if (target.startsWith("/")) window.location.assign(target);
                  else scrollTo(target);
                  setMenuOpen(false);
                }}
                className={`block w-full rounded-xl px-4 py-3 text-left text-sm font-medium transition hover:bg-white/10 ${target === "/investment-overview" ? "bg-[#BCE9D7] text-[#103B43]" : "text-white/90"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div id="top" className="relative z-10 mx-auto flex min-h-[580px] max-w-[1440px] items-end px-5 pb-14 pt-28 sm:min-h-[710px] sm:px-8 sm:pb-16 sm:pt-32 lg:px-12 lg:pb-20">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-4xl"
          >
            <div className="mb-5 flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#C9D9BF]">
              <span className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> Arbour Lake</span>
              <span className="h-1 w-1 rounded-full bg-[#E8B45C]" />
              <span>Northwest Calgary</span>
            </div>
            <motion.h1 initial={{ opacity: 0, x: -64 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.16, duration: 0.8, ease: [0.23, 1, 0.32, 1] }} className="max-w-3xl text-balance font-semibold text-[clamp(3.15rem,12vw,6.7rem)] leading-[0.9] tracking-[-0.055em] text-white" style={{ fontFamily: "Outfit, sans-serif" }}>
              Amazing Arbour Lake Home
            </motion.h1>
            <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-white/82 sm:mt-6 sm:text-xl" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>
              Located in North West Calgary&apos;s only Lake Community.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3 sm:mt-10">
              <button
                type="button"
                onClick={() => scrollTo("request")}
                className="inline-flex items-center gap-2 rounded-full bg-[#E5B158] px-6 py-3.5 text-sm font-bold text-[#123A45] shadow-[0_12px_30px_rgba(0,0,0,0.22)] transition hover:bg-[#F1C574] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                Request a Stay <ArrowUpRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTo("home")}
                className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/8 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                Explore the home <ArrowDown className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="relative overflow-hidden border-y border-[#21515B] bg-[#123A45] py-3" aria-label="Property highlights">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#123A45] to-transparent sm:w-16" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#123A45] to-transparent sm:w-16" />
        <div className={`arbour-ticker-inner flex items-center ${shouldReduceMotion ? "arbour-ticker-reduced" : ""}`}>
          {[...heroFacts, ...heroFacts].map((fact, index) => (
            <span key={`${fact}-${index}`} className="flex shrink-0 items-center">
              <span className="whitespace-nowrap px-4 text-sm font-semibold tracking-wide text-white sm:px-5">{fact}</span>
              <span className="text-lg font-bold text-[#E5B158]">●</span>
            </span>
          ))}
        </div>
      </section>

      <section id="home" className="scroll-mt-8 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto grid max-w-[1240px] gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-20">
          <motion.div initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.65 }}>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#6D8B72]">The Home</p>
            <h2 className="max-w-xl text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#173B42] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>
              Because where you stay in Calgary can completely change your trip.
            </h2>
            <div className="mt-7 space-y-5 text-[1.03rem] leading-8 text-[#46626A]">
              <p>
                This renovated <strong className="font-semibold text-[#254C56]">5 bedroom, 3.5 bathroom home in Arbour Lake</strong> was made for groups who want space to spread out, a great location, and something a little more memorable than another cookie cutter rental.
              </p>
              <p>
                Inside, the home is bright, modern and updated throughout. Outside, you have a rare <strong className="font-semibold text-[#254C56]">7,000 sq. ft. lot with your own custom pickleball court</strong>. Morning match before heading to Banff? Evening doubles after dinner? The court is yours.
              </p>
              <p>
                The layout is especially well suited for <strong className="font-semibold text-[#254C56]">families, extended families, two households travelling together, or groups who appreciate having separate spaces</strong>.
              </p>
              <p>
                The main home offers generous living and gathering areas, while the walkout lower level functions almost like a home of its own. It features <strong className="font-semibold text-[#254C56]">2 additional bedrooms, a separate entrance, its own kitchen and its own laundry</strong>.
              </p>
              <p>Everyone can stay under one roof without having to be in the same room all day.</p>
              <p className="font-medium text-[#254C56]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>
                Whether Calgary is your destination or your jumping off point for the Rockies, this house gives you the best of both.
              </p>
            </div>
            <div className="mt-9 flex items-center gap-5">
              <a
                href="https://pickleballranger.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex h-28 w-28 -rotate-12 flex-col items-center justify-center rounded-[48%] border-4 border-[#0C3A45] bg-[#E5B158] px-3 text-center text-[#103944] shadow-[0_14px_28px_rgba(18,58,69,0.24)] transition duration-200 hover:-translate-y-1 hover:rotate-0 hover:bg-[#F4CB73] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#173B42]"
              >
                <span className="text-[9px] font-extrabold leading-3 tracking-[0.08em]">Check Out my</span>
                <span className="mt-1 text-xs font-extrabold leading-3 tracking-[-0.03em]">Pickleball<br />App</span>
                <ArrowUpRight className="mt-1.5 h-3.5 w-3.5" />
                <span className="absolute -bottom-7 left-1/2 h-8 w-6 -translate-x-1/2 rounded-b-lg border-x-4 border-b-4 border-[#0C3A45] bg-[#CF993E]" aria-hidden="true" />
              </a>
              <p className="max-w-[230px] text-sm leading-6 text-[#5B7072]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>Your private court is ready. Find more ways to play with Pickleball Ranger.</p>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.7, delay: 0.1 }} className="relative">
            <div className="absolute -left-4 -top-4 hidden h-28 w-28 rounded-full border border-[#88A18C]/70 lg:block" />
            <div className="overflow-hidden rounded-[2.1rem] bg-[#DDE6DF] shadow-[0_24px_56px_rgba(25,58,66,0.16)]">
              <img src={photos.living} alt="Warm and spacious living room" className="h-full min-h-[430px] w-full object-cover object-center" loading="lazy" />
            </div>
            <div className="absolute -bottom-5 -left-3 rounded-2xl border border-white/50 bg-[#123A45] px-5 py-4 text-white shadow-xl sm:-left-8">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C3D9BD]">A rare outdoor feature</p>
              <p className="mt-1 text-base font-semibold">Your own pickleball court</p>
            </div>
          </motion.div>
        </div>

        <div className="mx-auto mt-24 grid max-w-[1240px] gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {propertyFacts.map(({ icon: Icon, label, value }, index) => (
            <motion.div key={label} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: index * 0.05 }} className="rounded-2xl border border-[#D5DED5] bg-white/70 p-5 shadow-[0_8px_20px_rgba(25,58,66,0.04)]">
              <Icon className="mb-5 h-5 w-5 text-[#53786B]" />
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#73907D]">{label}</p>
              <p className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-[#254C56]">{value}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section id="gallery" className="scroll-mt-8 bg-[#E9E4DB] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-[1240px]">
          <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#6D8B72]">Inside and out</p>
              <h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#173B42] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>
                Space for the whole group to settle in.
              </h2>
            </div>
            <p className="max-w-sm text-base leading-7 text-[#5A7075]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>
              A practical family home with places to gather, recharge, and play.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            {gallery.map((item, index) => (
              <motion.figure key={item.src} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.55, delay: index * 0.04 }} className={`${item.className} group relative min-h-[260px] overflow-hidden rounded-2xl bg-[#C9D7D0] md:min-h-[360px]`}>
                <img src={item.src} alt={item.alt} className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.035]" loading="lazy" />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent opacity-0 transition group-hover:opacity-100" />
              </motion.figure>
            ))}
          </div>
        </div>
      </section>

      <section id="arbour-lake" className="scroll-mt-8 bg-[#123A45] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <div>
              <div className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#C4DABF]"><Waves className="h-4 w-4" /> Arbour Lake</div>
              <h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-white sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>
                Northwest Calgary’s only lake community.
              </h2>
              <p className="mt-6 max-w-xl text-lg leading-8 text-white/72" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>
                A calm residential home base with mountain access, shopping, transit, and the water all part of the everyday backdrop.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <figure className="overflow-hidden rounded-2xl bg-[#0B2B34] sm:translate-y-10">
                <img src={photos.club} alt="Arbour Lake community clubhouse, tennis courts, and lake" className="h-64 w-full object-cover" loading="lazy" />
                <figcaption className="p-4 text-sm text-white/70">A connected community built around the lake.</figcaption>
              </figure>
              <figure className="overflow-hidden rounded-2xl bg-[#0B2B34]">
                <img src={photos.entry} alt="Arbour Lake community entry monument" className="h-64 w-full object-cover" loading="lazy" />
                <figcaption className="p-4 text-sm text-white/70">Established Northwest Calgary living.</figcaption>
              </figure>
            </div>
          </div>

          <div className="mt-16 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [Mountain, "Mountain access", "A convenient Northwest starting point for day trips toward Canmore, Banff, and the Rockies."],
              [TrainFront, "Crowfoot CTrain", "Direct transit access to central Calgary when you would rather leave the car behind."],
              [Trees, "Room to unwind", "Quiet residential streets, walking paths, and a relaxed local rhythm after a day out."],
              [Waves, "Lake life", "Seasonal opportunities around the private community lake. Ask about access during your stay."],
            ].map(([Icon, title, description]) => {
              const FeatureIcon = Icon as typeof Mountain;
              return (
                <div key={title as string} className="rounded-2xl border border-white/12 bg-white/[0.055] p-6">
                  <FeatureIcon className="h-5 w-5 text-[#E5B158]" />
                  <h3 className="mt-7 text-lg font-semibold text-white">{title as string}</h3>
                  <p className="mt-2 text-sm leading-6 text-white/63">{description as string}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto grid max-w-[1240px] gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:items-center">
          <div className="relative overflow-hidden rounded-[2rem] bg-[#D4E0D9] shadow-[0_24px_56px_rgba(25,58,66,0.15)]">
            <img src={photos.mountains} alt="Rocky Mountains and Moraine Lake canoes" className="min-h-[360px] w-full object-cover sm:min-h-[440px]" loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B2931]/80 via-transparent to-transparent" />
            <div className="absolute bottom-0 p-7 text-white sm:p-9">
              <Mountain className="mb-3 h-6 w-6 text-[#E5B158]" />
              <p className="text-2xl font-semibold tracking-[-0.025em]">Fast Mountain Access</p>
            </div>
          </div>
          <div className="lg:pl-8">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#6D8B72]">Northwest Calgary location</p>
            <h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#173B42] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>
              Fast Mountain Access
            </h2>
            <p className="mt-6 max-w-xl text-[1.05rem] leading-8 text-[#526C72]">
              You are positioned near <strong className="font-semibold text-[#254C56]">Stoney Trail and Crowchild Trail</strong>, making it easy to get out of Calgary without fighting your way through downtown first.
            </p>
            <p className="mt-5 max-w-xl text-[1.05rem] leading-8 text-[#526C72]">
              For guests planning day trips toward <strong className="font-semibold text-[#254C56]">Banff, Canmore and the Rocky Mountains</strong>, Northwest Calgary is one of the most convenient parts of the city to start from. Banff can be reached in roughly an hour depending on traffic and conditions.
            </p>
          </div>
        </div>
      </section>

      <section id="request" className="scroll-mt-8 bg-[#D9E2D9] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto grid max-w-[1240px] gap-12 lg:grid-cols-[0.78fr_1.22fr] lg:gap-20">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#58796A]">Plan your stay</p>
            <h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#173B42] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>
              Request a stay in Arbour Lake.
            </h2>
            <p className="mt-6 max-w-md text-[1.04rem] leading-8 text-[#49656A]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>
              Tell us a little about your group and preferred dates. We will follow up with availability and next steps.
            </p>
            <div className="mt-9 space-y-4">
              <div className="flex items-start gap-3"><UsersRound className="mt-0.5 h-5 w-5 text-[#56796A]" /><p className="text-sm leading-6 text-[#466168]">A flexible layout for families, extended families, and groups traveling together.</p></div>
              <div className="flex items-start gap-3"><CalendarDays className="mt-0.5 h-5 w-5 text-[#56796A]" /><p className="text-sm leading-6 text-[#466168]">Dates are reviewed personally so your stay can be matched to the right setup.</p></div>
            </div>
          </div>

          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.6 }} className="rounded-[1.75rem] bg-white p-6 shadow-[0_22px_48px_rgba(38,74,76,0.12)] sm:p-8">
            {submitted ? (
              <div className="flex min-h-[410px] flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E3EFD9] text-[#52796A]"><Check className="h-7 w-7" /></div>
                <h3 className="mt-6 text-2xl font-semibold text-[#173B42]">Your email draft is ready.</h3>
                <p className="mt-3 max-w-sm text-sm leading-6 text-[#5B7275]">Send the email from your mail app and we will reply with availability and next steps.</p>
                <button type="button" onClick={() => setSubmitted(false)} className="mt-7 text-sm font-semibold text-[#396170] underline underline-offset-4">Send another request</button>
              </div>
            ) : (
              <form onSubmit={requestStay} className="space-y-5">
                <div>
                  <p className="text-xl font-semibold text-[#173B42]">Stay request details</p>
                  <p className="mt-1 text-sm text-[#667E80]">This opens your email app. No form data is stored on this site.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-[#36575E]">Your name<input required value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-xl border border-[#D3DED5] bg-[#FBFCFA] px-4 py-3 text-[#173B42] outline-none transition focus:border-[#638877] focus:ring-2 focus:ring-[#BFD3BF]" placeholder="Full name" /></label>
                  <label className="block text-sm font-medium text-[#36575E]">Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-[#D3DED5] bg-[#FBFCFA] px-4 py-3 text-[#173B42] outline-none transition focus:border-[#638877] focus:ring-2 focus:ring-[#BFD3BF]" placeholder="you@example.com" /></label>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="block text-sm font-medium text-[#36575E]">Guests<select value={guests} onChange={(event) => setGuests(event.target.value)} className="mt-2 w-full rounded-xl border border-[#D3DED5] bg-[#FBFCFA] px-4 py-3 text-[#173B42] outline-none transition focus:border-[#638877] focus:ring-2 focus:ring-[#BFD3BF]">{[2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => <option key={count} value={count}>{count} guests</option>)}</select></label>
                  <label className="block text-sm font-medium text-[#36575E]">Check in<input type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className="mt-2 w-full rounded-xl border border-[#D3DED5] bg-[#FBFCFA] px-4 py-3 text-[#173B42] outline-none transition focus:border-[#638877] focus:ring-2 focus:ring-[#BFD3BF]" /></label>
                  <label className="block text-sm font-medium text-[#36575E]">Check out<input type="date" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} className="mt-2 w-full rounded-xl border border-[#D3DED5] bg-[#FBFCFA] px-4 py-3 text-[#173B42] outline-none transition focus:border-[#638877] focus:ring-2 focus:ring-[#BFD3BF]" /></label>
                </div>
                <label className="block text-sm font-medium text-[#36575E]">About your stay<textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={4} className="mt-2 w-full resize-none rounded-xl border border-[#D3DED5] bg-[#FBFCFA] px-4 py-3 text-[#173B42] outline-none transition focus:border-[#638877] focus:ring-2 focus:ring-[#BFD3BF]" placeholder="Tell us about your group or any questions you have." /></label>
                <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#174351] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#0D303B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#174351]"><Send className="h-4 w-4" /> Send stay request</button>
              </form>
            )}
          </motion.div>
        </div>
      </section>

      <footer className="bg-[#0C303A] px-5 py-12 text-white/65 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1240px] flex-col justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <p className="font-semibold tracking-[0.16em] text-white">ROYALSTR</p>
            <p className="mt-2 text-sm">Arbour Lake · Northwest Calgary</p>
            <p className="mt-5 max-w-xl text-xs leading-5 text-white/45">Property details and availability are subject to confirmation. Community lake access and guest privileges can vary. Please confirm all stay details before booking.</p>
          </div>
          <button type="button" onClick={() => scrollTo("top")} className="inline-flex items-center gap-2 text-sm font-semibold text-[#D6E1C9] transition hover:text-white">Back to top <ChevronDown className="h-4 w-4 rotate-180" /></button>
        </div>
      </footer>
    </main>
  );
}
