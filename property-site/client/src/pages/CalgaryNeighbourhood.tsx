/**
 * CalgaryNeighbourhood — Editorial neighbourhood guide for Currie and Marda Loop
 * Route: /calgary-currie/neighbourhood
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * SEO: Full meta tags, JSON-LD BreadcrumbList, internal links back to /calgary-currie
 * No dashes or hyphens in visible text
 */
import { Fragment, useEffect } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { ArrowLeft, MapPin, Coffee, Utensils, TreePine, Dumbbell, ShoppingBag, Star } from "lucide-react";
import { useRouteMetadata } from "@/hooks/useRouteMetadata";

// ── SEO meta injection ────────────────────────────────────────────────────────
const CURRIE_NEIGHBOURHOOD_METADATA = {
  title: "Inner-City Calgary Guide | Currie, Marda Loop and the Rockies",
  description: "Explore Currie, Marda Loop, downtown Calgary and practical day trips to Canmore, Banff and Lake Louise.",
  url: "https://premiumstays.vip/calgary-currie/neighbourhood",
  ogTitle: "Inner-City Calgary Guide | Currie, Marda Loop and the Rockies",
  ogDescription: "Explore Currie, Marda Loop, downtown Calgary and practical day trips to Canmore, Banff and Lake Louise.",
  image: "https://premiumstays.vip/manus-storage/currie-neighbourhood-preview_47e1d179.jpg",
  twitterTitle: "Inner-City Calgary Guide | RoyalSTR",
  twitterDescription: "Explore Calgary from Currie, with downtown attractions and Rockies day trips within reach.",
};

function useNeighbourhoodStructuredData() {
  useEffect(() => {
    // Inject JSON-LD breadcrumb
    const existing = document.getElementById("ld-neighbourhood");
    if (!existing) {
      const script = document.createElement("script");
      script.id = "ld-neighbourhood";
      script.type = "application/ld+json";
      script.text = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "RoyalSTR", "item": "https://premiumstays.vip" },
          { "@type": "ListItem", "position": 2, "name": "Calgary Currie Condo", "item": "https://premiumstays.vip/calgary-currie" },
          { "@type": "ListItem", "position": 3, "name": "Neighbourhood Guide", "item": "https://premiumstays.vip/calgary-currie/neighbourhood" },
        ],
      });
      document.head.appendChild(script);
    }

    return () => {
      document.getElementById("ld-neighbourhood")?.remove();
    };
  }, []);
}

// ── Section data ──────────────────────────────────────────────────────────────
const sections = [
  {
    id: "currie",
    icon: <Star className="w-5 h-5" />,
    label: "The Community",
    heading: "Currie: Calgary's Most Awarded Inner City Neighbourhood",
    body: [
      "Currie is not a neighbourhood that happened by accident. Built on the former Canadian Forces Base Calgary, it was master planned from the ground up to be a walkable, mixed use urban community with the density of a city and the intimacy of a village. It has won more urban planning awards than any other Calgary community in the past decade, and it shows in every detail: the generous sidewalks, the mature street trees planted at the outset, the ground floor retail that activates every corner.",
      "The architecture is intentionally varied. Victorian inspired rowhouses sit beside contemporary concrete and glass condos. Heritage brick facades face modern steel and timber structures. The result is a streetscape that feels genuinely lived in rather than freshly stamped from a suburban mould. Residents here are architects, designers, young professionals, and families who chose Currie specifically because it does not look or feel like the rest of Calgary.",
      "At its heart is the Currie Barracks community park, a generous green space that hosts summer markets, outdoor fitness classes, and informal gatherings. The community association is active and the neighbourhood Facebook group is the kind where people actually help each other. Currie is the rare new community that already has a soul.",
    ],
  },
  {
    id: "marda-loop",
    icon: <ShoppingBag className="w-5 h-5" />,
    label: "Marda Loop",
    heading: "Marda Loop: Calgary's Most Walkable Village",
    body: [
      "Eight minutes on foot from 370 Dieppe Drive SW, Marda Loop is the neighbourhood that Calgary residents consistently vote as the city's most liveable. It is a 33rd Avenue and 20th Street intersection that has evolved over 40 years into a genuine urban village: independent boutiques, acclaimed restaurants, specialty coffee roasters, yoga studios, wine bars, and a Saturday farmers market that draws people from across the city.",
      "The food scene alone justifies the walk. Calcutta Cricket Club serves some of the best Indian food in Western Canada. Vendome Cafe is a Calgary institution for brunch. Bonterra Trattoria has been the city's go to for Italian since 1996. Starbucks, Analog Coffee, and Phil and Sebastian all have outposts here for the caffeine dependent traveler.",
      "Marda Loop is also where Calgary's creative class shops. You will find independent bookstores, curated home goods, local fashion designers, and specialty food shops that do not exist anywhere else in the city. It is the kind of neighbourhood that makes visitors wonder why they did not stay longer.",
    ],
  },
  {
    id: "garrison-woods",
    icon: <TreePine className="w-5 h-5" />,
    label: "Garrison Woods",
    heading: "Garrison Woods: Tree Lined Streets and Quiet Ambition",
    body: [
      "Adjacent to both Currie and Marda Loop, Garrison Woods was the first phase of the former base redevelopment and has had two decades to mature into one of Calgary's most desirable inner city addresses. The streets are named after military figures and lined with elm trees that were transplanted at significant scale when the community was built, giving it a canopy that most new Calgary neighbourhoods will not have for another 30 years.",
      "The residential streets are quiet and walkable, with a mix of single family homes, townhouses, and low rise condos. The community has its own small commercial node on 33rd Avenue with a wine shop, a bakery, and a handful of independent restaurants. It borders the Glenmore Reservoir pathway system, which connects cyclists and runners to a 70 kilometre network of off leash paths that extends to Fish Creek Provincial Park in the south.",
    ],
  },
  {
    id: "dining",
    icon: <Utensils className="w-5 h-5" />,
    label: "Dining and Drinks",
    heading: "Where to Eat and Drink Within Walking Distance",
    body: [
      "The Veranda at The Stables is the neighbourhood anchor for craft beer. Located in a converted heritage stable building steps from 370 Dieppe Drive, it serves a rotating selection of local and regional craft beers alongside a food menu that punches well above its casual setting. The patio is one of the best in Calgary on a warm evening.",
      "Wild Rose Brewery, five minutes away, is one of Alberta's original craft breweries and a Calgary institution. Their Velvet Fog wheat ale has been on tap across the city for over 15 years. The taproom is relaxed and unpretentious, with a loyal local following.",
      "For coffee, the Marda Loop strip has multiple options within a 10 minute walk: Phil and Sebastian for precision espresso, Analog Coffee for a more relaxed neighbourhood vibe, and a Starbucks for the familiar. The neighbourhood also has a Safeway, a Co-op, and a Save-On-Foods within a 5 minute drive for self catering guests.",
    ],
  },
  {
    id: "outdoors",
    icon: <TreePine className="w-5 h-5" />,
    label: "Parks and Outdoors",
    heading: "Green Space, Pathways, and Day Trips",
    body: [
      "Calgary's inner city SW quadrant is unusually well served by green space. The Glenmore Reservoir pathway is a 16 kilometre loop around a protected reservoir that provides the city's drinking water. It is accessible from Garrison Woods and connects to the broader Bow River pathway system. Cyclists, runners, and dog walkers use it year round.",
      "Sandy Beach Park, 10 minutes by car, is a hidden gem: a natural beach on the Elbow River with a large off leash area and a playground. It is the kind of place that locals guard jealously and visitors discover by accident. Fish Creek Provincial Park, 14 minutes south, is one of the largest urban parks in Canada, with 80 kilometres of trails through coulees, wetlands, and riparian forest.",
      "For a mountain day trip, Canmore is an easy westbound drive from Currie. Plan ahead for seasonal traffic and check local conditions before leaving Calgary.",
    ],
  },
  {
    id: "fitness",
    icon: <Dumbbell className="w-5 h-5" />,
    label: "Fitness and Wellness",
    heading: "Staying Active in the Neighbourhood",
    body: [
      "The Glenmore Athletic Park, adjacent to the reservoir, has tennis courts, a running track, and sports fields. Lakeview Golf Course is 8 minutes away and offers a well maintained 18 hole public course with a driving range. The Garrison Woods community has its own outdoor fitness stations along the pathway.",
      "For indoor fitness, the Trico Centre for Family Wellness in Lakeview is a 10 minute drive and offers a full gym, an aquatic centre, and fitness classes. Multiple yoga and pilates studios operate along the Marda Loop strip, including YYC Cycle for spin classes and Modo Yoga for hot yoga.",
    ],
  },
  {
    id: "getting-around",
    icon: <MapPin className="w-5 h-5" />,
    label: "Getting Around",
    heading: "Location and Transit",
    body: [
      "370 Dieppe Drive SW sits in one of Calgary's most strategically located inner city communities. Downtown Calgary has straightforward access via Crowchild Trail or 14th Street SW. The Stampede grounds and airport are also directly reachable from Currie.",
      "The 17th Avenue SW corridor, Calgary's main entertainment and dining strip, is 5 minutes north. The Chinook Centre mall is 10 minutes south. For transit, the 37 bus on 33rd Avenue connects to the Chinook LRT station, which provides direct access to downtown and the airport.",
      "Secure underground parking is included with the rental. The building also has EV charging in the parkade. For guests without a vehicle, Uber and Lyft operate reliably in the area, and the neighbourhood is flat and walkable enough that a bicycle covers most daily needs.",
    ],
  },
  {
    id: "coffee",
    icon: <Coffee className="w-5 h-5" />,
    label: "A Note for the Discerning Guest",
    heading: "Why Currie Is the Right Base for Calgary",
    body: [
      "Most visitors to Calgary default to the Beltline or downtown for accommodation. Currie offers something those areas cannot: genuine neighbourhood character, walkable amenities, quiet streets, and straightforward access to downtown. You get the energy of the city without the noise of it.",
      "The community is young, design conscious, and well maintained. The neighbours are the kind who say hello. The brewery is the kind where the bartender remembers your order. The pathways are the kind where you go for a run and end up staying out for an hour.",
      "If you are visiting Calgary for the Stampede, a conference, a family event, or simply to explore one of Canada's most underrated cities, Currie is the base that makes the trip feel curated rather than transactional.",
    ],
  },
];

// Calgary editorial rhythm: each article chapter earns a distinct local-image interruption.
const currieEditorialInterruptions = [
  {
    eyebrow: "A Grounded Arrival",
    heading: "A community designed to make the everyday feel considered.",
    body: "Currie begins with the details you notice at walking pace: brick, tree canopy, generous sidewalks, and a neighbourhood that feels complete rather than newly introduced.",
    image: "/manus-storage/35_dsc05113_3600df51.webp",
  },
  {
    eyebrow: "Currie Local Note",
    heading: "Make Marda Loop your first stop.",
    body: "Begin with a quiet coffee, linger over the shopfronts, then let the neighbourhood set the pace for the rest of your Calgary day.",
    image: "/manus-storage/42_dsc04856_d101f7be.webp",
  },
  {
    eyebrow: "Tree Lined Calgary",
    heading: "The city softens when the streets open out.",
    body: "Garrison Woods is a natural counterpoint to downtown energy: mature streets, front porches, and an easy route for a restorative walk between plans.",
    image: "/manus-storage/44_dsc04844_7c4dfe27.webp",
  },
  {
    eyebrow: "A Table Nearby",
    heading: "Local meals are part of the itinerary.",
    body: "Walkable coffee, an unhurried brunch, or a late dinner with a good bottle are all closer than a guest expects from an inner city base.",
    image: "/manus-storage/39_dsc05116_d34a2f13.webp",
  },
  {
    eyebrow: "Day Trip Note",
    heading: "From a quiet Currie morning to the Rockies, Calgary gives your stay room to breathe.",
    body: "Start early, keep the car close, and allow the day to move at its own pace beyond the city limits.",
    image: "/manus-storage/49_dsc04871_7a2c3c43.webp",
  },
  {
    eyebrow: "Move Through It",
    heading: "A stay that leaves space for a slower afternoon.",
    body: "The appeal here is not a checklist. It is the choice to walk, pause, and find your own rhythm between neighbourhood stops.",
    image: "/manus-storage/47_dsc04859_87b8aa85.webp",
  },
  {
    eyebrow: "Calgary, Within Reach",
    heading: "A calm base changes the way the city feels.",
    body: "From Currie, the practical parts are close enough to disappear into the background, leaving more room for the plans that brought you here.",
    image: "/manus-storage/38_dsc05110_61031d6e.webp",
  },
];

// ── Component ─────────────────────────────────────────────────────────────────
export default function CalgaryNeighbourhood() {
  useRouteMetadata(CURRIE_NEIGHBOURHOOD_METADATA);
  useNeighbourhoodStructuredData();

  return (
    <div className="min-h-screen" style={{ background: "oklch(0.98 0.005 80)", fontFamily: "'Outfit', sans-serif" }}>

      {/* ── Top nav bar ── */}
      <nav
        className="sticky top-0 z-40 border-b"
        style={{
          background: "oklch(0.98 0.005 80 / 0.96)",
          backdropFilter: "blur(12px)",
          borderColor: "oklch(0.88 0.015 70)",
        }}
      >
        <div className="max-w-4xl mx-auto px-6 sm:px-10 h-14 flex items-center justify-between">
          <Link href="/calgary-currie">
            <span className="flex items-center gap-2 text-sm font-semibold text-[oklch(0.35_0.008_60)] hover:text-[oklch(0.60_0.12_42)] transition-colors cursor-pointer">
              <ArrowLeft className="w-4 h-4" />
              Back to Listing
            </span>
          </Link>
          <span
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[oklch(0.60_0.12_42)]"
          >
            <span className="flex h-5 w-5 items-center justify-center border border-[oklch(0.60_0.12_42)] font-extrabold">R</span>
            RoyalSTR · Neighbourhood Guide
          </span>
          <Link href="/calgary-currie">
            <span
              className="text-sm font-bold px-4 py-1.5 rounded transition-all duration-200 hover:opacity-80 cursor-pointer"
              style={{ background: "oklch(0.60 0.12 42)", color: "white" }}
            >
              Book Now
            </span>
          </Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <div
        className="relative py-20 sm:py-28 overflow-hidden"
        style={{ background: "oklch(0.14 0.01 55)" }}
      >
        <div className="max-w-4xl mx-auto px-6 sm:px-10 relative z-10">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-white/40 text-xs font-medium mb-6" aria-label="Breadcrumb">
            <Link href="/"><span className="hover:text-white/70 transition-colors cursor-pointer">RoyalSTR</span></Link>
            <span>/</span>
            <Link href="/calgary-currie"><span className="hover:text-white/70 transition-colors cursor-pointer">Calgary Currie</span></Link>
            <span>/</span>
            <span className="text-white/70">Neighbourhood Guide</span>
          </nav>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.23, 1, 0.32, 1] }}
          >
            <p
              className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-3"
            >
              Editorial Guide
            </p>
            <h1
              className="text-white font-extrabold leading-[0.92] mb-5"
              style={{
                fontSize: "clamp(2.4rem, 6vw, 4.5rem)",
                letterSpacing: "-0.03em",
              }}
            >
              Currie, Marda Loop<br />
              and Garrison Woods
            </h1>
            <p
              className="text-white/60 text-lg max-w-xl"
              style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
            >
              A guide to Calgary's most considered inner city neighbourhood, written for guests staying at 370 Dieppe Drive SW.
            </p>
          </motion.div>
        </div>

        {/* Decorative burnt sienna stripe */}
        <div
          className="absolute bottom-0 left-0 right-0 h-1"
          style={{ background: "oklch(0.60 0.12 42)" }}
        />
      </div>

      {/* ── Table of contents ── */}
      <div
        className="border-b py-5"
        style={{ borderColor: "oklch(0.88 0.015 70)", background: "oklch(0.96 0.008 75)" }}
      >
        <div className="max-w-4xl mx-auto px-6 sm:px-10">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="text-xs font-semibold text-[oklch(0.45_0.01_60)] hover:text-[oklch(0.60_0.12_42)] transition-colors uppercase tracking-wider"
              >
                {s.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ── Article body ── */}
      <main className="max-w-4xl mx-auto px-6 sm:px-10 py-16 sm:py-24">
        <div className="space-y-20">
          {sections.map((section, i) => {
            const interruption = currieEditorialInterruptions[i];
            const inverted = i % 2 === 1;

            return (
            <Fragment key={section.id}>
            <motion.article
              id={section.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
            >
              {/* Section eyebrow */}
              <div className="flex items-center gap-3 mb-4">
                <span
                  className="flex items-center justify-center w-8 h-8 rounded"
                  style={{ background: "oklch(0.60 0.12 42 / 0.12)", color: "oklch(0.60 0.12 42)" }}
                >
                  {section.icon}
                </span>
                <p
                  className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em]"
                >
                  {String(i + 1).padStart(2, "0")} · {section.label}
                </p>
              </div>

              {/* Heading */}
              <h2
                className="text-[oklch(0.18_0.008_60)] font-extrabold leading-tight mb-6"
                style={{
                  fontSize: "clamp(1.5rem, 3vw, 2.2rem)",
                  letterSpacing: "-0.02em",
                }}
              >
                {section.heading}
              </h2>

              {/* Body paragraphs */}
              <div className="space-y-5">
                {section.body.map((para, j) => (
                  <p
                    key={j}
                    className="text-[oklch(0.35_0.008_60)] leading-relaxed text-base sm:text-[1.05rem]"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {para}
                  </p>
                ))}
              </div>

              {/* Divider */}
              {i < sections.length - 1 && (
                <div
                  className="mt-12 h-px"
                  style={{ background: "oklch(0.88 0.015 70)" }}
                />
              )}
            </motion.article>
            {interruption && (
              <motion.aside
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
                className={`grid overflow-hidden border-l-4 border-[#B55432] sm:grid-cols-[1.05fr_0.95fr] ${inverted ? "bg-[#F4EFE8]" : "bg-[#211D1A]"}`}
              >
                <div className={`order-2 px-7 py-8 sm:px-10 sm:py-10 ${inverted ? "text-[#211D1A] sm:order-1" : "text-[#F4EFE8]"}`}>
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#B55432]">{interruption.eyebrow}</p>
                  <h3 className="mt-3 text-3xl font-extrabold leading-[1.02] tracking-[-0.03em]">{interruption.heading}</h3>
                  <p className={`mt-5 max-w-lg text-base leading-relaxed ${inverted ? "text-[#5d4c40]" : "text-[#F4EFE8]/75"}`} style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}>
                    {interruption.body}
                  </p>
                  <div className="mt-7 h-px w-16 bg-[#B55432]" />
                </div>
                <div className={`order-1 border-b-8 border-[#F4EFE8] sm:order-2 sm:border-b-0 ${inverted ? "sm:border-r-8" : "sm:border-l-8"}`}>
                  <img
                    src={interruption.image}
                    alt={`${interruption.eyebrow} in Calgary`}
                    className="h-full min-h-[240px] w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </motion.aside>
            )}
            </Fragment>
            );
          })}
        </div>

        {/* ── CTA block ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mt-20 rounded-sm p-10 text-center"
          style={{
            background: "oklch(0.14 0.01 55)",
            border: "1px solid oklch(0.60 0.12 42 / 0.3)",
          }}
        >
          <p
            className="text-[oklch(0.60_0.12_42)] text-[10px] font-bold uppercase tracking-[0.25em] mb-3"
          >
            RoyalSTR · 370 Dieppe Drive SW
          </p>
          <h2
            className="text-white font-extrabold mb-4"
            style={{
              fontSize: "clamp(1.6rem, 3.5vw, 2.5rem)",
              letterSpacing: "-0.02em",
            }}
          >
            Ready to Stay in Currie?
          </h2>
          <p
            className="text-white/60 mb-8 max-w-md mx-auto text-base"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            Book the striking inner city condo at 370 Dieppe Drive SW and experience the neighbourhood for yourself.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/calgary-currie">
              <span
                className="inline-flex items-center gap-2 font-bold text-sm px-8 py-3.5 rounded transition-all duration-200 hover:opacity-90 active:scale-[0.97] cursor-pointer"
                style={{ background: "oklch(0.60 0.12 42)", color: "white" }}
              >
                View the Listing
              </span>
            </Link>
            <a
              href="https://www.airbnb.ca/rooms/1710667113351696863?guests=1&adults=1&s=67&unique_share_id=f3dc21a4-788b-41ab-94dd-eef69b7c0f57"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-bold text-sm px-8 py-3.5 rounded transition-all duration-200 hover:bg-white/20 active:scale-[0.97]"
              style={{
                border: "1px solid rgba(255,255,255,0.3)",
                color: "white",
              }}
            >
              Book on Airbnb
            </a>
          </div>
        </motion.div>
      </main>

      {/* ── Footer ── */}
      <footer
        className="border-t py-8"
        style={{ borderColor: "oklch(0.88 0.015 70)", background: "oklch(0.96 0.008 75)" }}
      >
        <div className="max-w-4xl mx-auto px-6 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[oklch(0.55_0.01_60)] text-xs">
            © {new Date().getFullYear()} RoyalSTR. All rights reserved.
          </p>
          <div className="flex gap-6">
            <Link href="/calgary-currie">
              <span className="text-[oklch(0.55_0.01_60)] text-xs hover:text-[oklch(0.60_0.12_42)] transition-colors cursor-pointer">
                Calgary Currie Listing
              </span>
            </Link>
            <Link href="/">
              <span className="text-[oklch(0.55_0.01_60)] text-xs hover:text-[oklch(0.60_0.12_42)] transition-colors cursor-pointer">
                Vancouver Penthouse
              </span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
