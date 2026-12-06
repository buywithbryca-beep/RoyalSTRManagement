import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, Download, ExternalLink, FileSpreadsheet, FileText, Layers3, LockKeyhole, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { useRouteMetadata } from "@/hooks/useRouteMetadata";
import { comparableGroups, modelBars, resourceRows, strategies } from "@/lib/arbourInvestmentData";

const metadata = {
  title: "Arbour Lake Investment Overview | RoyalSTR",
  description: "Investment overview for 111 Arbour Lake Way NW with modeled short term rental strategies, live Calgary comparables, and downloadable analysis files.",
  url: "https://premiumstays.vip/investment-overview",
  ogTitle: "Arbour Lake Investment Overview | RoyalSTR",
  ogDescription: "Modeled short term rental strategies, live Calgary comparables, and owner downloads for 111 Arbour Lake Way NW.",
  image: "https://premiumstays.vip/manus-storage/arbour-lake-exterior_ff821718.webp",
  twitterTitle: "Arbour Lake Investment Overview | RoyalSTR",
  twitterDescription: "Modeled short term rental strategies, live Calgary comparables, and owner downloads.",
};

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="max-w-3xl">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#98742B]">{eyebrow}</p>
      <h2 className="mt-3 text-balance text-4xl font-semibold leading-[0.97] tracking-[-0.045em] text-[#171717] sm:text-5xl" style={{ fontFamily: "Outfit, sans-serif" }}>
        {title}
      </h2>
      {description && <p className="mt-5 max-w-2xl text-[1.02rem] leading-7 text-[#626262]">{description}</p>}
    </div>
  );
}

const strategyStyles = {
  entire: {
    card: "bg-[#242424] text-white",
    eyebrow: "text-[#E5BE64]",
    heading: "text-white",
    label: "text-white/45",
    value: "text-white",
    copy: "text-white/65",
  },
  upper: {
    card: "bg-[#D8E1CF] text-[#26352B]",
    eyebrow: "text-[#587058]",
    heading: "text-[#1F3125]",
    label: "text-[#5C725D]",
    value: "text-[#1F3125]",
    copy: "text-[#506350]",
  },
  basement: {
    card: "bg-[#DECBC0] text-[#3D2922]",
    eyebrow: "text-[#795246]",
    heading: "text-[#3A2822]",
    label: "text-[#7A5D53]",
    value: "text-[#3A2822]",
    copy: "text-[#694C42]",
  },
  split: {
    card: "bg-[#9EAEAA] text-[#1E3637]",
    eyebrow: "text-[#365657]",
    heading: "text-[#173536]",
    label: "text-[#3E5A5C]",
    value: "text-[#173536]",
    copy: "text-[#385153]",
  },
} as const;

export default function ArbourInvestmentOverview() {
  useRouteMetadata(metadata);

  return (
    <main className="min-h-screen bg-white text-[#171717]">
      <header className="sticky top-0 z-40 border-b border-black/10 bg-white/95 px-5 py-4 backdrop-blur sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1300px] items-center justify-between gap-4">
          <Link href="/" className="group inline-flex items-center gap-2 text-sm font-semibold text-[#242424] transition hover:text-[#98742B]">
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            <span className="hidden sm:inline">Return to Arbour Lake</span>
            <span className="sm:hidden">Home</span>
          </Link>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#272727]">RoyalSTR</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[#8B8B8B]">Owner investment overview</p>
          </div>
        </div>
      </header>

      <section className="border-b border-black/10 bg-[#181818] px-5 pb-20 pt-16 text-white sm:px-8 lg:px-12 lg:pb-24 lg:pt-20">
        <div className="mx-auto max-w-[1300px]">
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-[0.17em] text-[#D2AC53]">
            <span className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> 111 Arbour Lake Way NW</span>
            <span className="h-1 w-1 rounded-full bg-[#D2AC53]" />
            <span>Calgary, Alberta</span>
          </div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mt-7 grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div>
              <h1 className="max-w-4xl text-balance text-5xl font-semibold leading-[0.9] tracking-[-0.06em] text-white sm:text-6xl lg:text-7xl" style={{ fontFamily: "Outfit, sans-serif" }}>
                Three ways to operate one property.
              </h1>
              <p className="mt-7 max-w-2xl text-lg leading-8 text-white/70" style={{ fontFamily: "Lora, Georgia, serif", fontStyle: "italic" }}>
                A concise owner view of three rental configurations, modeled with two analyzer tools and benchmarked against live Airbnb comparables in Calgary.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-px overflow-hidden border border-white/15 bg-white/15">
              {[
                ["2", "Analyzer Tools Used"],
                ["3", "Rental strategies"],
                ["9", "Live comparables"],
                ["✓", "Conservative Estimates"],
              ].map(([number, label]) => (
                <div key={label} className="min-h-[112px] bg-[#202020] p-5 sm:p-6">
                  <p className="text-3xl font-semibold tracking-[-0.04em] text-[#E0B95E] sm:text-4xl">{number}</p>
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.14em] leading-4 text-white/50">{label}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <section className="border-b border-black/10 bg-[#F6F6F4] px-5 py-5 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1300px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-sm font-medium leading-6 text-[#343434]"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#98742B]" />Figures shown are modeled gross revenue estimates, not guaranteed income or profit.</p>
          <a href="#downloads" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-[#1A1A1A] underline decoration-[#D2AC53] decoration-2 underline-offset-4 transition hover:text-[#98742B]">Open downloads <ArrowUpRight className="h-4 w-4" /></a>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-[1300px]">
          <SectionHeading eyebrow="Investment overview" title="Built for flexibility, not a single operating assumption." description="This property can operate as one entire home, or as two independent listings: an upper home and a basement suite. These approaches are alternatives and should not be added together." />
          <div className="mt-12 grid gap-px border border-black/12 bg-black/12 md:grid-cols-2">
            {strategies.filter((strategy) => strategy.key !== "split").map((strategy, index) => {
              const style = strategyStyles[strategy.key];
              return (
                <motion.article
                  key={strategy.key}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: index * 0.05 }}
                  className={`relative min-h-[360px] p-7 sm:p-8 ${style.card}`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-[0.18em] ${style.eyebrow}`}>{strategy.subtitle}</p>
                  <h3 className={`mt-3 text-2xl font-semibold tracking-[-0.03em] ${style.heading}`}>{strategy.title}</h3>
                  <p className={`mt-7 text-xs font-bold uppercase tracking-[0.16em] ${style.label}`}>Estimated gross annual revenue</p>
                  <p className={`mt-2 text-2xl font-medium tracking-[-0.035em] ${style.value}`}>{strategy.range}</p>
                  <div className="mt-9 flex flex-wrap items-end gap-x-10 gap-y-5">
                    <div><p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${style.label}`}>Modeled annual</p><p className={`mt-1 text-4xl font-semibold tracking-[-0.055em] ${style.value}`}>{strategy.annual}</p></div>
                    <div><p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${style.label}`}>Approx. monthly</p><p className={`mt-1 text-xl font-semibold tracking-[-0.03em] ${style.value}`}>{strategy.monthly}</p></div>
                    {strategy.adr && <div><p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${style.label}`}>Modeled ADR</p><p className={`mt-1 text-xl font-semibold tracking-[-0.03em] ${style.value}`}>{strategy.adr}</p></div>}
                    {strategy.occupancy && <div><p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${style.label}`}>Modeled occupancy</p><p className={`mt-1 text-xl font-semibold tracking-[-0.03em] ${style.value}`}>{strategy.occupancy}</p></div>}
                  </div>
                  <p className={`mt-7 max-w-2xl text-sm leading-6 ${style.copy}`}>{strategy.detail}</p>
                </motion.article>
              );
            })}
            <motion.a
              href="https://bnbmanagement.ca/"
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: 0.24 }}
              className="group relative flex min-h-[360px] flex-col overflow-hidden bg-[radial-gradient(circle_at_82%_16%,rgba(255,255,255,0.16),transparent_26%),linear-gradient(135deg,#B7B7B5_0%,#898987_100%)] p-7 text-[#1E1E1E] transition hover:brightness-105 sm:p-8"
            >
              <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full border border-white/30" />
              <div className="absolute -right-1 -top-1 h-24 w-24 rounded-full border border-white/25" />
              <div className="relative flex items-start justify-between gap-4">
                <span className="bg-[#1F1F1F] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#E0B95E]">Highest modeled gross revenue</span>
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#D8B55B]/45 bg-[#232323] text-[#E7C365] shadow-[0_10px_22px_rgba(0,0,0,0.2)]"><LockKeyhole className="h-5 w-5" /></div>
              </div>
              <div className="relative mt-auto">
                <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#424240]"><Sparkles className="h-3.5 w-3.5 text-[#745C1F]" /> VIP owner strategy</p>
                <h3 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-[#1E1E1E]">A private unlock.</h3>
                <p className="mt-4 max-w-sm text-sm leading-6 text-[#3F3F3C]">Contact us to discuss the highest modeled gross revenue scenario and the operating details behind it.</p>
                <span className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[#1E1E1E] underline decoration-[#1E1E1E]/40 decoration-2 underline-offset-4 transition group-hover:decoration-[#1E1E1E]">Contact Us <ArrowUpRight className="h-4 w-4" /></span>
              </div>
            </motion.a>
            {strategies.filter((strategy) => strategy.key === "split").map((strategy) => (
              <motion.article
                key={strategy.key}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: 0.3 }}
                className="relative min-h-[360px] bg-[#355B5E] p-7 text-white md:col-span-2 sm:p-8"
              >
                <div className="absolute right-0 top-0 h-full w-1/3 bg-[radial-gradient(circle_at_90%_18%,rgba(229,177,88,0.2),transparent_35%)]" />
                <div className="relative grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-end">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F0C86E]">{strategy.subtitle}</p>
                    <h3 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">{strategy.title}</h3>
                    <p className="mt-6 max-w-md text-sm leading-6 text-white/68">{strategy.detail}</p>
                  </div>
                  <div className="flex flex-wrap items-end gap-x-10 gap-y-5 lg:justify-end">
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/48">Estimated gross annual revenue</p><p className="mt-1 text-2xl font-medium tracking-[-0.035em] text-white/88">{strategy.range}</p></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/48">Modeled annual</p><p className="mt-1 text-5xl font-semibold tracking-[-0.06em] text-white">{strategy.annual}</p></div>
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/48">Approx. monthly</p><p className="mt-1 text-xl font-semibold tracking-[-0.03em] text-white">{strategy.monthly}</p></div>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
          <div className="mt-6 flex flex-col gap-3 border-l-2 border-[#C99A2E] bg-[#FAFAFA] p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-3xl text-sm leading-6 text-[#4E4E4E]">The combined split strategy models approximately <strong className="font-semibold text-[#1F1F1F]">$5,900 more annual gross revenue</strong>, or roughly <strong className="font-semibold text-[#1F1F1F]">7% higher</strong>, than the modeled entire home strategy. It also requires managing two listing calendars, guest groups, and turnovers.</p>
            <Layers3 className="h-7 w-7 shrink-0 text-[#A17D30]" />
          </div>
        </div>
      </section>

      <section className="border-y border-black/10 bg-[#FAFAFA] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto grid max-w-[1300px] gap-12 lg:grid-cols-[0.73fr_1.27fr] lg:gap-20">
          <SectionHeading eyebrow="Modeled revenue comparison" title="A side by side view of annual modeled gross revenue." description="The highlighted strategy is not a guarantee or an automatic recommendation. It represents the modeled outcome when two listings operate independently." />
          <div className="space-y-7 self-end">
            {modelBars.map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex items-end justify-between gap-4"><span className={`text-sm font-semibold ${item.highlight ? "text-[#98742B]" : "text-[#333333]"}`}>{item.label}</span><span className={`text-xl font-semibold tracking-[-0.03em] ${item.highlight ? "text-[#98742B]" : "text-[#333333]"}`}>{item.annual}</span></div>
                <div className="h-3 w-full bg-[#E7E7E7]"><div className={`h-full ${item.tone}`} style={{ width: `${Math.round((item.amount / 88053) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="comparables" className="scroll-mt-8 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-[1300px]">
          <SectionHeading eyebrow="Live Airbnb comparables" title="See the actual Airbnb comparables." description="These are live Calgary listings used to benchmark the revenue analysis. The property names and the View Airbnb Listing actions are both clickable and open the live listing in a new tab." />
          <div className="mt-12 space-y-14">
            {comparableGroups.map((group) => (
              <section key={group.title}>
                <div className="mb-6 flex flex-col gap-2 border-b border-black/12 pb-5 sm:flex-row sm:items-end sm:justify-between"><div><h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#1D1D1D]">{group.title}</h3><p className="mt-1 text-sm text-[#737373]">{group.description}</p></div><span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#98742B]"><ExternalLink className="h-3.5 w-3.5" /> Clickable listings</span></div>
                <div className="grid gap-4 lg:grid-cols-3">
                  {group.items.map((item) => (
                    <article key={item.href} className="flex min-h-[285px] flex-col border border-black/12 bg-white p-6 transition hover:border-[#B9903B] hover:shadow-[0_12px_28px_rgba(0,0,0,0.07)]">
                      <div className="flex min-h-7 items-start justify-between gap-3">{item.badge ? <span className="bg-[#FFF3CE] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.13em] text-[#7B5D1D]">{item.badge}</span> : <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#989898]">Calgary comparable</span>}<ExternalLink className="h-4 w-4 shrink-0 text-[#A1A1A1]" /></div>
                      <a href={item.href} target="_blank" rel="noopener noreferrer" className="mt-5 text-xl font-semibold leading-7 tracking-[-0.03em] text-[#1E1E1E] underline decoration-[#D2AC53]/0 underline-offset-4 transition hover:decoration-[#D2AC53]">{item.title}</a>
                      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-black/10 pt-5"><div><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#989898]">Annual</p><p className="mt-1 text-sm font-semibold">{item.revenue}</p></div><div><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#989898]">ADR</p><p className="mt-1 text-sm font-semibold">{item.adr}</p></div><div><p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#989898]">Occupancy</p><p className="mt-1 text-sm font-semibold">{item.occupancy}</p></div></div>
                      <a href={item.href} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center justify-center gap-2 border border-black bg-[#1C1C1C] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-white transition hover:bg-[#98742B] hover:border-[#98742B]">View Airbnb Listing <ArrowUpRight className="h-3.5 w-3.5" /></a>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>

      <section id="downloads" className="scroll-mt-8 border-y border-black/10 bg-[#F6F6F4] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="mx-auto max-w-[1300px]">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end"><SectionHeading eyebrow="Owner download center" title="Every calculator and report, ready to download." description="Download the supplied PDF analyzer outputs, calculator workbooks, and Calgary comparable reports for each modeled strategy." /><div className="inline-flex items-center gap-2 border border-[#D4D4D4] bg-white px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#5D5D5D]"><Download className="h-4 w-4 text-[#98742B]" /> 9 documents</div></div>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {resourceRows.map((resource) => (
              <article key={resource.strategy} className="border border-black/12 bg-white p-6">
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#98742B]">Strategy files</p>
                <h3 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#1D1D1D]">{resource.strategy}</h3>
                <p className="mt-3 min-h-12 text-sm leading-6 text-[#6B6B6B]">{resource.description}</p>
                <div className="mt-6 divide-y divide-black/10 border-y border-black/10">
                  {resource.files.map((file) => (
                    <a key={file.href} href={file.href} download className="group flex items-center justify-between gap-4 py-4"><span className="flex items-center gap-3 text-sm font-semibold text-[#383838]">{file.type === "XLSX" ? <FileSpreadsheet className="h-5 w-5 text-[#3D6C45]" /> : <FileText className="h-5 w-5 text-[#B53F36]" />}{file.label}</span><span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.13em] text-[#98742B] transition group-hover:text-[#1C1C1C]">{file.type} <Download className="h-3.5 w-3.5" /></span></a>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-[#181818] px-5 py-12 text-white/60 sm:px-8 lg:px-12">
        <div className="mx-auto grid max-w-[1300px] gap-8 lg:grid-cols-[0.45fr_1.55fr]">
          <div><p className="font-semibold tracking-[0.16em] text-white">ROYALSTR</p><p className="mt-2 text-sm text-white/45">111 Arbour Lake Way NW</p></div>
          <p className="text-xs leading-6 text-white/45">Revenue projections are estimates based on current market data, analyzer assumptions and comparable Airbnb listings available at the time of analysis. Actual performance may vary based on pricing, seasonality, property presentation, reviews, management, operating costs, market conditions and other factors. Figures shown represent estimated gross revenue and are not guaranteed income or profit.</p>
        </div>
      </footer>
    </main>
  );
}
