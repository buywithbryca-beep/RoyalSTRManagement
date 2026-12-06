import { FormEvent, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Bath,
  BedDouble,
  CalendarDays,
  Check,
  ChevronDown,
  CircleParking,
  Clock3,
  ConciergeBell,
  DoorOpen,
  Dumbbell,
  House,
  MapPin,
  Menu,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UsersRound,
  UtensilsCrossed,
  WashingMachine,
  Wifi,
} from "lucide-react";
import { motion } from "framer-motion";
import { copperfieldFeaturePhotos, copperfieldMetadata, copperfieldPhotos } from "@/lib/copperfieldData";
import { useRouteMetadata } from "@/hooks/useRouteMetadata";

const highlights = [
  { icon: BedDouble, label: "Bedrooms", value: "3" },
  { icon: Bath, label: "Bathrooms", value: "2.5" },
  { icon: House, label: "Living space", value: "1,500 sq ft" },
  { icon: UsersRound, label: "Guest capacity", value: "Up to 6" },
];

const gallery = [
  { source: copperfieldPhotos[1], alt: "Bright Copperfield living room", span: "md:col-span-7" },
  { source: copperfieldPhotos[4], alt: "Copperfield kitchen island with pendant lighting", span: "md:col-span-5" },
  { source: copperfieldPhotos[5], alt: "Quartz kitchen with large island", span: "md:col-span-5" },
  { source: copperfieldPhotos[8], alt: "Open kitchen and dining space", span: "md:col-span-7" },
  { source: copperfieldPhotos[22], alt: "Copperfield primary bedroom", span: "md:col-span-6" },
  { source: copperfieldPhotos[27], alt: "Modern bathroom with quartz counter", span: "md:col-span-6" },
  { source: copperfieldPhotos[37], alt: "Copperfield upper level hallway", span: "md:col-span-5" },
  { source: copperfieldPhotos[38], alt: "Copperfield bedroom with workspace", span: "md:col-span-7" },
];

const amenities = [
  { icon: UtensilsCrossed, label: "Stocked kitchen", copy: "Quartz counters, a generous island, and the practical details for longer stays." },
  { icon: WashingMachine, label: "In suite laundry", copy: "Washer and dryer inside the townhome for an easier routine." },
  { icon: Wifi, label: "Wi Fi and smart TV", copy: "Reliable connectivity and a 60 inch TV for winding down." },
  { icon: CircleParking, label: "Free street parking", copy: "Straightforward street parking for guests and visitors." },
  { icon: ConciergeBell, label: "Private entrance", copy: "A separate entry and smart lock make late arrivals simple." },
  { icon: Sparkles, label: "Newer finishings", copy: "Luxury vinyl plank flooring, 9 foot ceilings, and an airy modern plan." },
];

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function Copperfield() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", dates: "", guests: "2", message: "" });

  useRouteMetadata(copperfieldMetadata);

  const requestStay = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const subject = encodeURIComponent("Stay Request: Copperfield Townhome");
    const body = encodeURIComponent(`Name: ${form.name}\nEmail: ${form.email}\nPreferred dates: ${form.dates || "To be confirmed"}\nGuests: ${form.guests}\n\nMessage:\n${form.message}`);
    window.location.href = `mailto:buywithbry.ca@gmail.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  const setField = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#EEF1F5] text-[#1C2B3C]">
      <section id="top" className="relative isolate min-h-[720px] overflow-hidden bg-[#172536] sm:min-h-[800px]">
        <img src={copperfieldPhotos[1]} alt="Bright living room in the Copperfield townhome" className="absolute inset-0 h-full w-full object-cover object-center" fetchPriority="high" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(13,27,43,0.94)_0%,rgba(18,37,55,0.69)_42%,rgba(18,37,55,0.23)_78%,rgba(18,37,55,0.57)_100%)]" />
        <div className="absolute inset-0 opacity-[0.11]" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.35) 0.7px, transparent 0.7px)", backgroundSize: "7px 7px" }} />
        <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-[#152637]/85 to-transparent" />

        <nav className="relative z-20 mx-auto flex max-w-[1440px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <button type="button" onClick={() => scrollTo("top")} className="text-left text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            <span className="block text-lg font-semibold tracking-[0.1em]" style={{ fontFamily: "Lora, Georgia, serif" }}>ROYALSTR</span>
            <span className="mt-1 block text-[10px] uppercase tracking-[0.18em] text-[#C0D0E1]">Copperfield · Southeast Calgary</span>
          </button>
          <div className="hidden items-center gap-7 md:flex">
            {[["The Townhome", "home"], ["Gallery", "gallery"], ["Indoor Golf", "golf"], ["130 Ave", "130-ave"], ["Copperfield", "location"]].map(([label, target]) => (
              <button key={target} type="button" onClick={() => scrollTo(target)} className="text-sm font-medium text-white/78 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{label}</button>
            ))}
            <button type="button" onClick={() => scrollTo("request")} className="border border-white/35 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white hover:text-[#1A344F] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Request a Stay</button>
          </div>
          <button type="button" onClick={() => setMenuOpen((current) => !current)} className="flex h-10 w-10 items-center justify-center border border-white/35 bg-black/10 text-white backdrop-blur md:hidden" aria-label="Open Copperfield menu" aria-expanded={menuOpen}><Menu className="h-5 w-5" /></button>
        </nav>

        {menuOpen && (
          <div className="absolute right-5 top-[76px] z-30 w-60 border border-white/15 bg-[#1A3148]/95 p-3 shadow-2xl backdrop-blur md:hidden">
            {[["The Townhome", "home"], ["Gallery", "gallery"], ["Indoor Golf", "golf"], ["130 Ave", "130-ave"], ["Copperfield", "location"], ["Request a Stay", "request"]].map(([label, target]) => (
              <button key={target} type="button" onClick={() => { if (target.startsWith("/")) window.location.assign(target); else scrollTo(target); setMenuOpen(false); }} className={`block w-full px-4 py-3 text-left text-sm font-medium transition hover:bg-white/10 ${target.startsWith("/") ? "bg-[#B6CDE0] text-[#1A344F]" : "text-white/88"}`}>{label}</button>
            ))}
          </div>
        )}

        <div className="relative z-10 mx-auto flex min-h-[610px] max-w-[1440px] items-end px-5 pb-14 pt-28 sm:min-h-[710px] sm:px-8 sm:pb-16 sm:pt-32 lg:px-12 lg:pb-20">
          <motion.div initial={{ opacity: 0, x: -48 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.82, ease: [0.23, 1, 0.32, 1] }} className="max-w-4xl">
            <div className="mb-5 flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#CBDCEC]"><span className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> Copperfield</span><span className="h-1 w-1 rounded-full bg-[#B6CDE0]" /><span>Southeast Calgary</span><span className="border border-[#B6CDE0]/60 bg-[#B6CDE0]/15 px-2.5 py-1 text-[#E2F0FA]">Available Spring 2027</span></div>
            <h1 className="max-w-3xl text-balance leading-[0.9] tracking-[-0.055em] text-white" style={{ fontFamily: "Outfit, sans-serif", textShadow: "0 2px 0 rgba(255,255,255,0.10), 0 -2px 1px rgba(0,0,0,0.22)" }}><span className="mb-2 block text-[clamp(1rem,2.1vw,1.5rem)] font-medium tracking-[0.03em] text-[#D8E8F4]">The</span><span className="block text-[clamp(3.1rem,10vw,6.8rem)] font-semibold">Chic Copperfield</span><span className="mt-2 block text-[clamp(2.1rem,5.8vw,4.3rem)] font-normal tracking-[-0.03em] text-[#B6CDE0]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>Townhouse</span></h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/82 sm:mt-6 sm:text-xl" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>A newer, fully furnished home for assignment length stays, family visits, and a comfortable Calgary reset.</p>
            <div className="mt-9 flex flex-wrap gap-3 sm:mt-10">
              <button type="button" onClick={() => scrollTo("request")} className="inline-flex items-center gap-2 bg-[#B6CDE0] px-6 py-3.5 text-sm font-bold text-[#17324D] shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition hover:bg-[#D5E4EF] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Request a Stay <ArrowUpRight className="h-4 w-4" /></button>
              <button type="button" onClick={() => scrollTo("home")} className="inline-flex items-center gap-2 border border-white/35 bg-white/8 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/18 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Explore the townhome <ArrowDown className="h-4 w-4" /></button>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#243C56] py-3 text-white" aria-label="Copperfield property highlights">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#243C56] to-transparent sm:w-16" /><div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#243C56] to-transparent sm:w-16" />
        <div className="copperfield-ticker flex items-center">{["Available Spring 2027", "3 Bedrooms", "2.5 Bathrooms", "1,500 sq ft", "Sleeps up to 6", "Indoor Golf Sim Coming Soon", "Large Balcony", "Private Smart Lock Entry", "9 Minutes to South Health Campus", "30 Day Minimum Stay", "Available Spring 2027", "3 Bedrooms", "2.5 Bathrooms", "1,500 sq ft", "Sleeps up to 6", "Indoor Golf Sim Coming Soon", "Large Balcony", "Private Smart Lock Entry", "9 Minutes to South Health Campus", "30 Day Minimum Stay"].map((item, index) => <span key={`${item}-${index}`} className="flex shrink-0 items-center"><span className="whitespace-nowrap px-4 text-sm font-semibold tracking-wide sm:px-5">{item}</span><span className="text-lg text-[#C8DBEB]">◆</span></span>)}</div>
      </section>

      <section id="home" className="scroll-mt-8 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto grid max-w-[1240px] gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-20">
          <motion.div initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.65 }}>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#587694]">The Townhome</p>
            <h2 className="max-w-xl text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#1B2D41] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>Thoughtful space for a stay that feels settled.</h2>
            <div className="mt-7 space-y-5 text-[1.04rem] leading-8 text-[#51657A]">
              <p>A spacious newer townhome with an open plan main level, three private bedrooms, and the comforts that make longer stays feel natural from day one.</p>
              <p>Luxury vinyl plank floors, 9 foot ceilings, and a large kitchen island give the shared spaces a bright, composed feel. Pendant lighting and quartz counters carry through the kitchen and bathrooms.</p>
              <p className="font-medium text-[#284866]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>A calm place to start the day, come home after a shift, and spend time together without crowding each other.</p>
            </div>
          </motion.div>
          <motion.figure initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.68, delay: 0.1 }} className="relative border-[10px] border-white bg-white shadow-[0_25px_58px_rgba(26,48,72,0.20)]">
            <img src={copperfieldPhotos[4]} alt="Copperfield kitchen island with pendant lighting" className="min-h-[430px] w-full object-cover" loading="lazy" />
            <figcaption className="absolute -bottom-5 -left-3 bg-[#203950] px-5 py-4 text-white shadow-xl sm:-left-8"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#BFD5E7]">Gather around</p><p className="mt-1 text-base font-semibold">A kitchen made for real meals</p></figcaption>
          </motion.figure>
        </div>
        <div className="mx-auto mt-24 grid max-w-[1240px] gap-3 sm:grid-cols-2 lg:grid-cols-4">{highlights.map(({ icon: Icon, label, value }, index) => <motion.div key={label} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: index * 0.05 }} className="border border-[#CFD9E3] bg-[#F8FAFC] p-5 shadow-[0_9px_24px_rgba(32,57,80,0.06)]"><Icon className="mb-5 h-5 w-5 text-[#547896]" /><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#71869A]">{label}</p><p className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-[#284866]">{value}</p></motion.div>)}</div>
      </section>

      <section id="gallery" className="scroll-mt-8 bg-[#DDE5ED] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-[1240px]">
          <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#587694]">Inside the home</p><h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#1B2D41] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>Designed for everyday comfort.</h2></div><p className="max-w-sm text-base leading-7 text-[#566D82]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>Bright shared spaces, soft bedrooms, and practical details throughout.</p></div>
          <div className="grid gap-4 md:grid-cols-12">{gallery.map((item, index) => <motion.figure key={item.source} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.55, delay: index * 0.04 }} className={`${item.span} group overflow-hidden border-[7px] border-white bg-white shadow-[0_14px_30px_rgba(38,59,82,0.17)]`}><img src={item.source} alt={item.alt} className="h-full min-h-[260px] w-full object-cover transition duration-700 group-hover:scale-[1.035] md:min-h-[360px]" loading="lazy" /></motion.figure>)}</div>
        </div>
      </section>

      <section id="golf" className="scroll-mt-8 bg-[#122131] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto grid max-w-[1240px] gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:gap-16">
          <motion.div initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.62 }}>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#B9D7E9]">A stay with a better backswing</p>
            <h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-white sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>An indoor golf studio to call your own.</h2>
            <p className="mt-6 max-w-xl text-lg leading-8 text-white/72" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>Practice, play, or settle a friendly competition without leaving the house.</p>
            <div className="mt-9 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">{[["Rapsodo", "Launch Monitor"], ["11 × 8", "Enclosure with impact screen"], ["Large", "Indoor putting green"]].map(([value, label]) => <div key={label} className="border border-white/12 bg-white/[0.055] px-5 py-4"><p className="text-lg font-semibold text-[#D9EBF7]">{value}</p><p className="mt-1 text-sm leading-5 text-white/58">{label}</p></div>)}</div>
          </motion.div>
          <motion.figure initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.65, delay: 0.08 }} className="relative overflow-hidden border-[8px] border-[#DDE8F0] bg-[#0B1520] shadow-[0_22px_60px_rgba(0,0,0,0.42)]"><img src={copperfieldFeaturePhotos.golfSimulator} alt="Planned Copperfield indoor golf studio setup" className="aspect-[1.49] w-full object-cover" loading="lazy" /><div className="absolute inset-0 flex flex-col items-center justify-center bg-[#102337]/65 px-5 text-center text-white"><p className="text-[clamp(2rem,6vw,4.5rem)] font-black leading-none tracking-[0.08em] text-[#E7F4FC]" style={{ fontFamily: "Outfit, sans-serif" }}>COMING SOON</p><p className="mt-4 max-w-sm text-sm font-semibold uppercase tracking-[0.16em] text-[#D1E5F2] sm:text-base">Indoor golf studio not available yet</p></div></motion.figure>
        </div>
      </section>

      <section className="bg-[#EEF1F5] px-5 py-20 sm:px-8 lg:px-12 lg:py-28"><div className="mx-auto grid max-w-[1240px] gap-12 lg:grid-cols-[1fr_1fr] lg:items-center"><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#587694]">Outside, your time</p><h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#1B2D41] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>A place to linger when the day is done.</h2><p className="mt-6 max-w-xl text-[1.04rem] leading-8 text-[#526A7F]">The generous balcony gives you a sunny, private setting for a slower morning, a casual evening, or a little extra room to enjoy Calgary’s longer days.</p><div className="mt-5 max-w-xl border-l-4 border-[#547896] bg-[#DCE6EF] px-5 py-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#284866]">Seasonal availability</p><p className="mt-2 text-base font-semibold leading-7 text-[#284866]">The full outdoor setup shown in the photos is not available during winter.</p></div><p className="mt-5 max-w-lg text-base leading-7 text-[#284866]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>Available Spring 2027 for stays that make space for both routine and downtime.</p></div><div className="grid gap-4 sm:grid-cols-2"><figure className="border-[7px] border-white bg-white shadow-[0_14px_30px_rgba(38,59,82,0.17)]"><img src={copperfieldFeaturePhotos.balcony} alt="Copperfield outdoor space" className="aspect-[1.49] w-full object-cover" loading="lazy" /></figure><figure className="border-[7px] border-white bg-white shadow-[0_14px_30px_rgba(38,59,82,0.17)] sm:mt-10"><img src={copperfieldFeaturePhotos.balconyBar} alt="Copperfield outdoor entertaining setup" className="aspect-[1.49] w-full object-cover" loading="lazy" /></figure></div></div></section>

      <section id="130-ave" className="scroll-mt-8 bg-[#E0E9F1] px-5 py-20 sm:px-8 lg:px-12 lg:py-28"><div className="mx-auto max-w-[1240px]"><div className="grid gap-9 lg:grid-cols-[0.88fr_1.12fr] lg:items-end"><div><p className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#557A9B]"><MapPin className="h-4 w-4" /> Everyday convenience</p><h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#1B2D41] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>One easy route to 130 Ave.</h2><p className="mt-6 max-w-xl text-[1.04rem] leading-8 text-[#526A7F]">South Trail Crossing and the 130 Ave SE commercial corridor put groceries, fitness, restaurants, retail, and daily essentials within an approximate 8 minute, 4.5 km drive.</p><p className="mt-5 max-w-lg text-base leading-7 text-[#284866]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>A practical location that makes a longer Calgary stay feel simpler.</p></div><div className="grid gap-3 sm:grid-cols-2"><div className="border border-[#BFCFDD] bg-[#F7FAFC] p-5 shadow-[0_10px_26px_rgba(32,57,80,0.08)]"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#66819B]">Drive time</p><p className="mt-2 text-4xl font-semibold tracking-[-0.04em] text-[#284866]">8 min</p><p className="mt-2 text-sm leading-6 text-[#5A7085]">Approximate time to 130 Ave shopping.</p></div><div className="border border-[#BFCFDD] bg-[#F7FAFC] p-5 shadow-[0_10px_26px_rgba(32,57,80,0.08)]"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#66819B]">Distance</p><p className="mt-2 text-4xl font-semibold tracking-[-0.04em] text-[#284866]">4.5 km</p><p className="mt-2 text-sm leading-6 text-[#5A7085]">Approximate route from the townhome.</p></div></div></div><div className="mt-12 grid gap-7 lg:grid-cols-[1.05fr_0.95fr]"><motion.figure initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.18 }} transition={{ duration: 0.6 }} className="overflow-hidden border-[8px] border-white bg-white shadow-[0_22px_48px_rgba(38,59,82,0.17)]"><img src={copperfieldFeaturePhotos.distanceTo130Ave} alt="Custom route map from Copperfield to 130 Avenue shopping" className="aspect-square w-full object-cover" loading="lazy" /></motion.figure><div className="grid gap-7"><figure className="overflow-hidden border-[8px] border-white bg-white shadow-[0_18px_38px_rgba(38,59,82,0.15)]"><img src={copperfieldFeaturePhotos.map130Ave} alt="Custom 130 Avenue South Trail Crossing map" className="aspect-[4/3] w-full object-cover" loading="lazy" /></figure><p className="text-xs leading-5 text-[#6B8094]">Travel times and distances are approximate and depend on traffic and route conditions.</p></div></div><div className="mt-12 border border-[#C4D2DF] bg-[#F7FAFC] p-6 shadow-[0_12px_28px_rgba(38,59,82,0.06)] sm:p-8"><div className="flex flex-col justify-between gap-4 md:flex-row md:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#557A9B]">Along the 130 Ave corridor</p><h3 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[#1B2D41]" style={{ fontFamily: "Outfit, sans-serif" }}>20 everyday destinations within reach.</h3></div><p className="max-w-sm text-sm leading-6 text-[#5A7085]">Retailers, groceries, fitness, and restaurants for the details that shape a longer stay.</p></div><div className="mt-8 grid gap-7 md:grid-cols-3"><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-[#547896]">Groceries and essentials</p><ul className="space-y-3 text-sm leading-5 text-[#39556E]"><li>Walmart Supercentre</li><li>Real Canadian Superstore</li><li>Shoppers Drug Mart</li><li>Lina’s Italian Market</li><li>PetSmart</li><li>Staples</li></ul></div><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-[#547896]">Retail and home</p><ul className="space-y-3 text-sm leading-5 text-[#39556E]"><li>Canadian Tire</li><li>The Home Depot</li><li>Winners and Homesense</li><li>Sport Chek</li><li>la Vie en Rose</li><li>Carter’s OshKosh</li><li>The Shoe Company</li><li>Structube</li></ul></div><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-[#547896]">Fitness and dining</p><ul className="space-y-3 text-sm leading-5 text-[#39556E]"><li>GoodLife Fitness</li><li>The Keg Steakhouse and Bar</li><li>Montana’s BBQ and Bar</li><li>Cora Breakfast and Lunch</li><li>Earls</li><li>Boston Pizza</li></ul></div></div></div></div></section>

      <section id="location" className="scroll-mt-8 bg-[#203950] px-5 py-20 text-white sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-[1240px]">
          <div className="grid gap-14 lg:grid-cols-[0.88fr_1.12fr] lg:items-end"><div><p className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#C6D9EA]"><MapPin className="h-4 w-4" /> Copperfield convenience</p><h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-white sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>Close to the essentials, easy to come home to.</h2><p className="mt-6 max-w-xl text-lg leading-8 text-white/72" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>A calm residential setting with healthcare, fitness, shopping, and practical city access all within reach.</p></div><figure className="overflow-hidden border-[8px] border-white bg-white shadow-[0_20px_46px_rgba(0,0,0,0.24)]"><img src={copperfieldPhotos[8]} alt="Copperfield open kitchen and dining area" className="h-80 w-full object-cover" loading="lazy" /></figure></div>
          <div className="mt-16 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[[Clock3, "South Health Campus", "About 9 minutes for an easy assignment or appointment commute."], [Dumbbell, "Seton YMCA", "About 10 minutes to fitness, recreation, and community programming."], [ShoppingBag, "Shopping nearby", "130 Avenue and McKenzie Towne are about 7 minutes away."], [DoorOpen, "Easy city access", "Stoney Trail helps connect you to the rest of Calgary." ]].map(([Icon, title, copy]) => { const FeatureIcon = Icon as typeof Clock3; return <div key={title as string} className="border border-white/14 bg-white/[0.06] p-6"><FeatureIcon className="h-5 w-5 text-[#C6D9EA]" /><h3 className="mt-7 text-lg font-semibold">{title as string}</h3><p className="mt-2 text-sm leading-6 text-white/63">{copy as string}</p></div>; })}</div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 lg:px-12 lg:py-28"><div className="mx-auto grid max-w-[1240px] gap-12 lg:grid-cols-[1fr_1fr] lg:items-center"><figure className="border-[10px] border-white bg-white shadow-[0_24px_56px_rgba(38,59,82,0.17)]"><img src={copperfieldPhotos[28]} alt="Peaceful furnished Copperfield bedroom" className="min-h-[380px] w-full object-cover" loading="lazy" /></figure><div className="lg:pl-8"><p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#587694]">Stay details</p><h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#1B2D41] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>Long enough to settle in.</h2><p className="mt-6 max-w-xl text-[1.05rem] leading-8 text-[#526A7F]">This home is set up for furnished stays of 30 days or more, with a comfortable private upper level, separate entry, and everything needed to keep daily life simple.</p><div className="mt-8 grid gap-3 sm:grid-cols-2">{amenities.map(({ icon: Icon, label, copy }) => <div key={label} className="border border-[#D2DCE6] bg-[#F8FAFC] p-4"><Icon className="h-4 w-4 text-[#557A9B]" /><h3 className="mt-4 text-sm font-bold text-[#284866]">{label}</h3><p className="mt-2 text-sm leading-6 text-[#607689]">{copy}</p></div>)}</div></div></div></section>

      <section id="request" className="scroll-mt-8 bg-[#D8E2EC] px-5 py-20 sm:px-8 lg:px-12 lg:py-28"><div className="mx-auto grid max-w-[1240px] gap-12 lg:grid-cols-[0.78fr_1.22fr] lg:gap-20"><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#557A9B]">Plan your stay</p><h2 className="text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-[#1B2D41] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>Request a stay in Copperfield.</h2><p className="mt-6 max-w-md text-[1.04rem] leading-8 text-[#50687D]" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>Share your dates and a little about your stay. We will follow up personally with availability and next steps.</p><div className="mt-9 space-y-4"><div className="flex items-start gap-3"><CalendarDays className="mt-0.5 h-5 w-5 text-[#557A9B]" /><p className="text-sm leading-6 text-[#51687C]">Furnished stays are offered for 30 days or more, up to 180 days.</p></div><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 text-[#557A9B]" /><p className="text-sm leading-6 text-[#51687C]">Arrival instructions are provided privately after a reservation is confirmed.</p></div></div></div><motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.6 }} className="border border-white/80 bg-white p-6 shadow-[0_22px_48px_rgba(38,74,76,0.14)] sm:p-8">{submitted ? <div className="flex min-h-[410px] flex-col items-center justify-center text-center"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DCEAF5] text-[#496F90]"><Check className="h-7 w-7" /></div><h3 className="mt-6 text-2xl font-semibold text-[#1B2D41]">Your email draft is ready.</h3><p className="mt-3 max-w-sm text-sm leading-6 text-[#5C7286]">Send the email from your mail app and we will reply with availability and next steps.</p><button type="button" onClick={() => setSubmitted(false)} className="mt-7 text-sm font-semibold text-[#365B7A] underline underline-offset-4">Send another request</button></div> : <form onSubmit={requestStay} className="space-y-5"><div><p className="text-xl font-semibold text-[#1B2D41]">Stay request details</p><p className="mt-1 text-sm text-[#657A8D]">This opens your email app. No form data is stored on this site.</p></div><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-[#38566F]">Your name<input required value={form.name} onChange={(event) => setField("name", event.target.value)} className="mt-2 w-full border border-[#CAD7E2] bg-[#FAFCFE] px-4 py-3 text-[#1B2D41] outline-none transition focus:border-[#6689A9] focus:ring-2 focus:ring-[#B8D0E4]" placeholder="Full name" /></label><label className="block text-sm font-medium text-[#38566F]">Email<input required type="email" value={form.email} onChange={(event) => setField("email", event.target.value)} className="mt-2 w-full border border-[#CAD7E2] bg-[#FAFCFE] px-4 py-3 text-[#1B2D41] outline-none transition focus:border-[#6689A9] focus:ring-2 focus:ring-[#B8D0E4]" placeholder="you@example.com" /></label></div><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-[#38566F]">Preferred dates<input value={form.dates} onChange={(event) => setField("dates", event.target.value)} className="mt-2 w-full border border-[#CAD7E2] bg-[#FAFCFE] px-4 py-3 text-[#1B2D41] outline-none transition focus:border-[#6689A9] focus:ring-2 focus:ring-[#B8D0E4]" placeholder="Month and duration" /></label><label className="block text-sm font-medium text-[#38566F]">Guests<select value={form.guests} onChange={(event) => setField("guests", event.target.value)} className="mt-2 w-full border border-[#CAD7E2] bg-[#FAFCFE] px-4 py-3 text-[#1B2D41] outline-none transition focus:border-[#6689A9] focus:ring-2 focus:ring-[#B8D0E4]">{[1,2,3,4,5,6].map((count) => <option key={count} value={count}>{count} {count === 1 ? "guest" : "guests"}</option>)}</select></label></div><label className="block text-sm font-medium text-[#38566F]">About your stay<textarea value={form.message} onChange={(event) => setField("message", event.target.value)} rows={4} className="mt-2 w-full resize-none border border-[#CAD7E2] bg-[#FAFCFE] px-4 py-3 text-[#1B2D41] outline-none transition focus:border-[#6689A9] focus:ring-2 focus:ring-[#B8D0E4]" placeholder="Tell us about your visit or assignment." /></label><button type="submit" className="inline-flex w-full items-center justify-center gap-2 bg-[#284866] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#1A344F] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#284866]"><ArrowUpRight className="h-4 w-4" /> Send stay request</button></form>}</motion.div></div></section>

      <footer className="bg-[#172536] px-5 py-12 text-white/65 sm:px-8 lg:px-12"><div className="mx-auto flex max-w-[1240px] flex-col justify-between gap-8 sm:flex-row sm:items-end"><div><p className="font-semibold tracking-[0.14em] text-white" style={{ fontFamily: "Lora, Georgia, serif" }}>ROYALSTR</p><p className="mt-2 text-sm">Copperfield · Southeast Calgary</p><p className="mt-5 max-w-xl text-xs leading-5 text-white/45">Property details and availability are subject to confirmation. Guest arrival details are shared privately after a reservation is confirmed.</p></div><button type="button" onClick={() => scrollTo("top")} className="inline-flex items-center gap-2 text-sm font-semibold text-[#C7D9EA] transition hover:text-white">Back to top <ChevronDown className="h-4 w-4 rotate-180" /></button></div></footer>
    </main>
  );
}
