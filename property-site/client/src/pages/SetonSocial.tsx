import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  BookOpen,
  Check,
  DoorOpen,
  House,
  MapPin,
  Menu,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wifi,
  X,
} from "lucide-react";
import {
  setonSampleAssets as images,
  setonAddress,
  setonMapsUrl,
} from "@/lib/setonSampleData";
import { useRouteMetadata } from "@/hooks/useRouteMetadata";
import SetonContactForm from "@/components/SetonContactForm";
import "./SetonSocial.css";

const metadata = {
  title: "The Seton Social | A Calgary Stay, Well Considered",
  description:
    "Explore The Seton Social, a three bedroom townhouse concept at 19826 45 St SE, Calgary. A modern home, a connected neighbourhood and your digital guest guide.",
  url: "https://premiumstays.vip/seton-social",
  ogTitle: "The Seton Social | Calgary, Well Considered",
  ogDescription:
    "A magazine inspired look at a modern Seton townhouse, urban living and a thoughtful guest experience.",
  image: "https://premiumstays.vip" + images.hero,
  twitterTitle: "The Seton Social | Calgary",
  twitterDescription:
    "Everything at your doorstep. Discover the Seton townhouse concept and digital welcome guide.",
};
const gallery = [
  {
    src: images.living,
    label: "The living edit",
    detail: "Warm textures. Room to unwind.",
    caption: "Living room design concept",
  },
  {
    src: images.kitchen,
    label: "The gathering place",
    detail: "Good mornings begin here.",
    caption: "Kitchen design concept",
  },
  {
    src: images.bedroom,
    label: "A slower start",
    detail: "A soft landing after a full day.",
    caption: "Bedroom concept, virtually staged",
  },
  {
    src: images.snack,
    label: "A thoughtful welcome",
    detail: "The little things that make a stay.",
    caption: "Welcome tray styling inspiration. Contents may vary.",
  },
  {
    src: images.detail,
    label: "The finishing touches",
    detail: "A little personality in every corner.",
    caption: "Living space styling inspiration",
  },
  {
    src: images.golf,
    label: "Something playful",
    detail: "An idea for a more memorable stay.",
    caption: "Proposed indoor golf concept, not a current amenity",
  },
];
const faqs = [
  [
    "What kind of home is The Seton Social?",
    "The concept centres on a three bedroom, 2.5 bathroom townhouse with approximately 1,500 square feet, at 19826 45 St SE in Calgary’s Seton community.",
  ],
  [
    "Where do I find the guest welcome guide?",
    "Use the highlighted Guest Guide button at the top of this page. Check In, Check Out, Parking and Wi Fi are easy to reach, with recommendations for your Calgary stay.",
  ],
  [
    "Is the indoor golf room available?",
    "The golf room shown is a proposed entertainment concept. It is not a confirmed or currently available amenity.",
  ],
  [
    "Are these the finished property photos?",
    "The exterior is virtually staged and the interior photos illustrate the proposed design. Final furnishings and amenities would be confirmed before a stay.",
  ],
  [
    "Can I book this home here?",
    "This is the concept edition, not an active booking website. Contact BNBManagement.ca to discuss the property and its next steps.",
  ],
];
function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      entries =>
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            el.classList.add("ss-seen");
            observer.unobserve(el);
          }
        }),
      { threshold: 0.08 }
    );
    el.classList.add("ss-reveal");
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
function Stamp({ chapter, text }: { chapter: string; text: string }) {
  return (
    <div className="ss-stamp">
      <span>{chapter}</span>
      <span>{text}</span>
      <Plus size={14} aria-hidden="true" />
    </div>
  );
}
export default function SetonSocial() {
  useRouteMetadata(metadata);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<number | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const oldRobots = document.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    const prior = oldRobots?.content;
    if (oldRobots) oldRobots.content = "noindex, nofollow, noarchive";
    return () => {
      if (oldRobots) oldRobots.content = prior ?? "";
    };
  }, []);
  useEffect(() => {
    if (!menuOpen && selectedPhoto === null) return;
    const prior = document.body.style.overflow;
    const focus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => closeButton.current?.focus(), 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSelectedPhoto(null);
      }
      if (selectedPhoto !== null && event.key === "ArrowRight")
        setSelectedPhoto((selectedPhoto + 1) % gallery.length);
      if (selectedPhoto !== null && event.key === "ArrowLeft")
        setSelectedPhoto((selectedPhoto + gallery.length - 1) % gallery.length);
      if (event.key === "Tab") {
        const elements = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".ss-modal button, .ss-modal a[href]"
          )
        );
        const first = elements[0],
          last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prior;
      window.removeEventListener("keydown", onKey);
      focus?.focus();
    };
  }, [menuOpen, selectedPhoto]);

  return (
    <main className="seton-social">
      <div className="ss-issue">
        <span>THE STAY EDIT</span>
        <span>SETON, CALGARY</span>
        <span>THE CONCEPT EDITION · 01</span>
      </div>
      <header className="ss-nav">
        <Link
          href="/seton-social"
          className="ss-brand"
          aria-label="The Seton Social home"
        >
          THE SETON
          <br />
          <strong>SOCIAL.</strong>
        </Link>
        <nav aria-label="Seton page navigation" className="ss-desktop-nav">
          <a href="#the-home">The home</a>
          <a href="#neighbourhood">The neighbourhood</a>
          <a href="#gallery">The gallery</a>
          <a href="/portfolio-investment">Currie + Radium portfolios</a>
        </nav>
        <div className="ss-nav-actions">
          <Link
            href="/sample-guest-guide"
            className="ss-button ss-coral ss-guide-glow"
          >
            <BookOpen size={17} />
            <span>Guest Guide</span>
            <ArrowUpRight size={17} />
          </Link>
          <button
            type="button"
            className="ss-menu-button"
            aria-label="Open Seton menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={22} />
          </button>
        </div>
      </header>

      <section className="ss-cover" aria-labelledby="seton-heading">
        <div className="ss-cover-main">
          <div className="ss-cover-image">
            <img
              src={images.hero}
              alt="Virtually staged twilight exterior of the Seton townhouse"
              fetchPriority="high"
            />
            <div className="ss-cover-labels">
              <span>AN URBAN STAY</span>
              <span>19826 45 ST SE</span>
            </div>
            <span className="ss-photo-note">Exterior, virtually staged</span>
          </div>
          <div className="ss-cover-title">
            <div>
              <p>A CALGARY STAY, WELL CONSIDERED.</p>
              <h1 id="seton-heading">
                THE SETON
                <br />
                <span>SOCIAL.</span>
              </h1>
            </div>
            <a
              href="#the-home"
              aria-label="Discover the home"
              className="ss-cover-arrow"
            >
              <ArrowDown size={30} />
            </a>
          </div>
        </div>
        <aside className="ss-cover-rail">
          <span className="ss-kicker">THE GOOD LIFE, CLOSE BY</span>
          <img
            src={images.bedroom}
            alt="Virtually staged navy and rust bedroom concept"
          />
          <h2>
            Stay in.
            <br />
            <em>Step out.</em>
          </h2>
          <p>
            A modern townhouse. A genuinely connected neighbourhood. A little
            more room to enjoy Calgary.
          </p>
          <a
            href={setonMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="ss-text-link"
          >
            <MapPin size={16} />
            Find us in Seton
            <ArrowUpRight size={16} />
          </a>
          <Link href="/sample-guest-guide" className="ss-rail-guide">
            <span>Your stay, simplified.</span>
            <strong>
              Open the Guest Guide <ArrowUpRight size={18} />
            </strong>
          </Link>
        </aside>
      </section>
      <div className="ss-facts">
        <span>
          <BedDouble size={18} />
          <strong>3</strong> bedrooms
        </span>
        <span>
          <House size={18} />
          <strong>2.5</strong> bathrooms
        </span>
        <span>
          <Plus size={18} />
          <strong>~1,500</strong> sq. ft.
        </span>
        <span>
          <MapPin size={18} />
          Seton, Southeast Calgary
        </span>
      </div>

      <section id="the-home" className="ss-chapter ss-intro">
        <Stamp chapter="01" text="THE PROPERTY STORY" />
        <Reveal>
          <div className="ss-title-grid">
            <h2>
              EVERYTHING AT
              <br />
              YOUR <em>DOORSTEP.</em>
            </h2>
            <div className="ss-side-copy">
              <span className="ss-kicker">
                LESS RUNNING AROUND. MORE LIVING.
              </span>
              <p>
                Modern urban living in the heart of Seton. A home imagined
                around good design, everyday ease and the kind of stay that
                feels like your own.
              </p>
            </div>
          </div>
        </Reveal>
        <Reveal className="ss-home-grid">
          <figure>
            <button
              className="ss-photo-button"
              type="button"
              onClick={() => setSelectedPhoto(0)}
              aria-label="Open living room photo"
            >
              <img
                src={images.living}
                alt="Warm modern living room design concept"
                loading="lazy"
              />
              <span className="ss-expand">
                <Plus size={20} />
              </span>
            </button>
            <figcaption>01 / THE LIVING EDIT · DESIGN CONCEPT</figcaption>
          </figure>
          <div className="ss-home-copy">
            <span className="ss-kicker">A LITTLE MORE ROOM TO BE YOU</span>
            <h3>
              Not just a place
              <br />
              <em>to put your bags.</em>
            </h3>
            <p>
              Spread out, settle in and make yourself at home. The three bedroom
              townhouse concept gives families, friends and longer stay
              travellers space to gather, with quieter corners when you need
              them.
            </p>
            <p>
              Warm wood, midnight blue and earthy accents create a considered
              interior. The palette is polished, but the feeling is easy.
            </p>
            <a href="#gallery" className="ss-text-link">
              Explore the design edit <ArrowUpRight size={18} />
            </a>
          </div>
        </Reveal>
        <div className="ss-room-pair">
          <Reveal>
            <figure>
              <button
                className="ss-photo-button"
                onClick={() => setSelectedPhoto(1)}
                aria-label="Open kitchen photo"
              >
                <img
                  src={images.kitchen}
                  alt="Bright kitchen design concept with green accents"
                  loading="lazy"
                />
                <span className="ss-expand">
                  <Plus size={20} />
                </span>
              </button>
              <figcaption>
                <strong>THE GATHERING PLACE.</strong>
                <span>Kitchen concept · made for slow mornings.</span>
              </figcaption>
            </figure>
          </Reveal>
          <Reveal>
            <figure>
              <button
                className="ss-photo-button"
                onClick={() => setSelectedPhoto(2)}
                aria-label="Open bedroom photo"
              >
                <img
                  src={images.bedroom}
                  alt="Virtually staged bedroom with navy and burnt coral details"
                  loading="lazy"
                />
                <span className="ss-expand">
                  <Plus size={20} />
                </span>
              </button>
              <figcaption>
                <strong>A SOFTER LANDING.</strong>
                <span>Bedroom concept · switch off, settle in.</span>
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      <section id="guest-guide" className="ss-guest-section">
        <Stamp chapter="02" text="YOUR STAY COMPANION" />
        <Reveal className="ss-guest-grid">
          <div>
            <span className="ss-kicker">ARRIVE. CONNECT. EXPLORE.</span>
            <h2>
              THE GUIDE
              <br />
              TO A <em>GOOD STAY.</em>
            </h2>
            <p>
              Your property gets its own custom website, paired with a guest app
              designed around your home. Everything guests reach for first, from
              arrival details and Wi Fi to parking and local favourites, in one
              easy place.
            </p>
            <Link
              href="/sample-guest-guide"
              className="ss-button ss-coral ss-guide-glow ss-app-glow"
            >
              Open your custom guest app <ArrowUpRight size={20} />
            </Link>
          </div>
          <div className="ss-guide-preview">
            <div className="ss-guide-top">
              <BookOpen size={22} />
              <span>
                THE SETON SOCIAL
                <br />
                <strong>WELCOME GUIDE</strong>
              </span>
              <span className="ss-online-dot" />
            </div>
            <div className="ss-guide-tiles">
              {[
                { id: "arrival", icon: DoorOpen, label: "Check In" },
                { id: "wifi", icon: Wifi, label: "Wi Fi" },
                { id: "parking", icon: MapPin, label: "Parking" },
                { id: "favourites", icon: Sparkles, label: "Favourites" },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={`/sample-guest-guide#tab=${item.id}`}
                  >
                    <span>
                      <Icon size={30} strokeWidth={1.6} />
                    </span>
                    <strong>{item.label}</strong>
                    <ArrowUpRight size={14} />
                  </Link>
                );
              })}
            </div>
            <div className="ss-guide-bottom">
              <Check size={15} />
              <span>Mobile friendly. Easy to navigate.</span>
            </div>
          </div>
        </Reveal>
      </section>

      <section id="neighbourhood" className="ss-chapter ss-local">
        <Stamp chapter="03" text="THE NEIGHBOURHOOD EDIT" />
        <Reveal className="ss-title-grid">
          <h2>
            OUT THE DOOR.
            <br />
            <em>INTO SETON.</em>
          </h2>
          <div className="ss-side-copy">
            <p>
              Calgary’s downtown of the south brings recreation, dining,
              everyday essentials and entertainment together. More of the day
              within reach, less of it spent in the car.
            </p>
            <a
              href={setonMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="ss-text-link"
            >
              Explore the neighbourhood <ArrowUpRight size={18} />
            </a>
          </div>
        </Reveal>
        <Reveal className="ss-neighbourhood-feature">
          <img
            src={images.seton}
            alt="Seton urban district community sign"
            loading="lazy"
          />
          <div>
            <span className="ss-kicker">A COMMUNITY WITH ITS OWN ENERGY</span>
            <h3>
              Big city living.
              <br />
              <em>A local rhythm.</em>
            </h3>
            <p>
              Start with coffee. Pick up the essentials. Make room for a swim, a
              film or an unhurried dinner. Seton’s urban district gives the
              everyday a little more possibility.
            </p>
            <div className="ss-local-tags">
              <span>RECREATION</span>
              <span>DINING</span>
              <span>SHOPPING</span>
              <span>SOUTH HEALTH CAMPUS</span>
            </div>
          </div>
        </Reveal>
        <div
          className="ss-community-grid"
          aria-label="Seton neighbourhood photographs"
        >
          {[
            {
              src: images.ymca,
              title: "Brookfield Residential YMCA",
              subtitle: "Recreation in the heart of Seton",
              query: "Brookfield Residential YMCA at Seton Calgary",
            },
            {
              src: images.pool,
              title: "Make a splash",
              subtitle: "Pools, waterslides and a lazy river at the YMCA",
              query: "Brookfield Residential YMCA at Seton Calgary",
            },
            {
              src: images.library,
              title: "A little time to slow down",
              subtitle: "Seton Library, in the same community facility",
              query: "Seton Library Calgary",
            },
            {
              src: images.hospital,
              title: "South Health Campus",
              subtitle: "A major part of this connected urban district",
              query: "South Health Campus Calgary",
            },
          ].map(item => (
            <Reveal key={item.title}>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noreferrer"
                className="ss-community-photo"
              >
                <img
                  src={item.src}
                  alt={
                    item.title === "Make a splash"
                      ? "Indoor pool, waterslides and lazy river at the Seton YMCA"
                      : item.title === "A little time to slow down"
                        ? "Seton Library and recreation facility entrance"
                        : item.title
                  }
                  loading="lazy"
                />
                <div>
                  <span className="ss-kicker">THE NEIGHBOURHOOD</span>
                  <h3>
                    {item.title}
                    <ArrowUpRight size={20} aria-hidden="true" />
                  </h3>
                  <p>{item.subtitle}</p>
                </div>
              </a>
            </Reveal>
          ))}
        </div>
        <p className="ss-community-note">
          Neighbourhood facilities, not amenities inside the home. Check each
          venue for hours, admission and availability.
        </p>
        <div className="ss-local-cards">
          {[
            {
              number: "01",
              title: "A world of recreation.",
              copy: "The Brookfield Residential YMCA at Seton brings a 50 metre pool, waterslides, a lazy river, ice rinks and fitness facilities together with a library and theatre.",
              url: "https://www.ymcacalgary.org/locations/brookfield-residential-ymca-seton",
              cta: "Explore the YMCA",
            },
            {
              number: "02",
              title: "A reason to step out.",
              copy: "Local coffee, family friendly dining, daily shopping and the Cineplex Seton cinema. Useful essentials and good little plans, in the same neighbourhood.",
              url: "https://www.google.com/maps/search/?api=1&query=Seton+Urban+District+Calgary",
              cta: "Open the local map",
            },
            {
              number: "03",
              title: "A connected Calgary base.",
              copy: "South Health Campus is a major part of the district. Deerfoot Trail and Stoney Trail connect the area with the rest of Calgary and journeys beyond the city.",
              url: "https://www.google.com/maps/search/?api=1&query=South+Health+Campus+Calgary",
              cta: "Find South Health Campus",
            },
          ].map(item => (
            <Reveal key={item.number}>
              <article>
                <span className="ss-card-number">{item.number}</span>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="ss-text-link"
                >
                  {item.cta}
                  <ArrowUpRight size={16} />
                </a>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="ss-play-section">
        <Stamp chapter="04" text="MAKE ROOM FOR PLAY" />
        <Reveal className="ss-play-feature">
          <figure>
            <img
              src={images.golf}
              alt="Proposed indoor golf entertainment concept"
              loading="lazy"
            />
            <figcaption>
              PROPOSED GOLF ROOM CONCEPT · NOT A CURRENT AMENITY
            </figcaption>
          </figure>
          <div>
            <span className="ss-kicker">A DIFFERENT KIND OF NIGHT IN</span>
            <h2>
              LESS ORDINARY.
              <br />
              <em>MORE PLAY.</em>
            </h2>
            <p>
              A playful indoor golf concept imagines a new way to gather after a
              day in the city. A little friendly competition. A little extra
              personality.
            </p>
            <span className="ss-proposed">
              <Trophy size={16} />
              Proposed entertainment concept
            </span>
          </div>
        </Reveal>
        <div className="ss-golf-links">
          {[
            {
              src: images.launchpad,
              name: "LaunchPad Golf",
              detail: "A round, a bite, a good time.",
              url: "https://www.launchpadgolf.com/",
            },
            {
              src: images.mckenzie,
              name: "McKenzie Meadows",
              detail: "Take your game outdoors.",
              url: "https://www.mckenziemeadows.com/",
            },
          ].map(item => (
            <a key={item.name} href={item.url} target="_blank" rel="noreferrer">
              <img src={item.src} alt={item.name} loading="lazy" />
              <div>
                <span className="ss-kicker">THE SOUTH CALGARY PLAY LIST</span>
                <h3>
                  {item.name}
                  <ArrowUpRight size={20} />
                </h3>
                <p>{item.detail}</p>
              </div>
            </a>
          ))}
        </div>
      </section>

      <section id="gallery" className="ss-chapter ss-gallery">
        <Stamp chapter="05" text="THE VISUAL EDIT" />
        <Reveal className="ss-gallery-heading">
          <h2>
            TAKE A<br />
            <em>CLOSER LOOK.</em>
          </h2>
          <p>
            The little details that make a stay.
            <br />
            Select a photo or open the full gallery.
          </p>
        </Reveal>
        <div className="ss-photo-grid ss-details-spread">
          {[3, 4].map(index => {
            const photo = gallery[index];
            return (
              <button
                type="button"
                key={photo.src}
                onClick={() => setSelectedPhoto(index)}
                aria-label={`View ${photo.label} full size`}
              >
                <img src={photo.src} alt={photo.caption} loading="lazy" />
                <span>
                  {photo.label}
                  <Plus size={18} />
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="ss-text-link ss-gallery-open"
          onClick={() => setSelectedPhoto(0)}
        >
          Open full gallery <ArrowUpRight size={18} />
        </button>
        <p className="ss-caption">
          Bedroom and interior concepts are virtually staged. Welcome tray and
          styling photos are inspiration; final furnishings, contents and
          amenities would be confirmed before a stay.
        </p>
      </section>

      <section id="investors" className="ss-investor-callout">
        <div>
          <span className="ss-kicker">THE OWNER EDITION</span>
          <h2>
            LOVE THE HOME.
            <br />
            <em>EXPLORE THE NUMBERS.</em>
          </h2>
          <p>
            A separate investor overview brings together the supplied research,
            comparable listings and a five year planning scenario. Read the
            assumptions, open the original PDF reports and see how we help
            launch, operate and grow your short term rental business.
          </p>
          <Link href="/seton-investment-overview" className="ss-services-entry">
            What we do for you <ArrowUpRight size={18} />
          </Link>
          <a href="/portfolio-investment" className="ss-services-entry">
            Currie + Radium portfolios <ArrowUpRight size={18} />
          </a>
        </div>
        <Link href="/seton-investment-overview" className="ss-investor-link">
          <ShieldCheck size={32} />
          <span>INVESTOR OVERVIEW</span>
          <strong>
            The investment
            <br />
            edition.
          </strong>
          <span className="ss-investor-link-bottom">
            Explore the reports
            <ArrowUpRight size={26} />
          </span>
        </Link>
      </section>

      <section className="ss-chapter ss-faq">
        <Stamp chapter="06" text="GOOD TO KNOW" />
        <div className="ss-faq-grid">
          <h2>
            A FEW
            <br />
            <em>GOOD QUESTIONS.</em>
          </h2>
          <div>
            {faqs.map(([question, answer], index) => (
              <article key={question}>
                <button
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  aria-expanded={openFaq === index}
                  aria-controls={`ss-faq-${index}`}
                >
                  <span>{question}</span>
                  {openFaq === index ? <Minus size={20} /> : <Plus size={20} />}
                </button>
                {openFaq === index && <p id={`ss-faq-${index}`}>{answer}</p>}
              </article>
            ))}
          </div>
        </div>
      </section>

      <SetonContactForm />

      <footer className="ss-footer">
        <div className="ss-footer-top">
          <h2>
            YOUR NEXT CHAPTER,
            <br />
            <em>WELL CONSIDERED.</em>
          </h2>
          <a
            href="https://bnbmanagement.ca/"
            target="_blank"
            rel="noreferrer"
            className="ss-button ss-paper"
          >
            Talk to BNBManagement.ca <ArrowUpRight size={18} />
          </a>
        </div>
        <div className="ss-footer-middle">
          <span className="ss-brand">
            THE SETON
            <br />
            <strong>SOCIAL.</strong>
          </span>
          <div>
            <p>{setonAddress}</p>
            <a href={setonMapsUrl} target="_blank" rel="noreferrer">
              Open directions <ArrowUpRight size={14} />
            </a>
          </div>
          <div>
            <Link href="/sample-guest-guide">
              Guest Guide
              <ArrowUpRight size={14} />
            </Link>
            <Link href="/seton-investment-overview">
              Investor edition
              <ArrowUpRight size={14} />
            </Link>
            <a href="/portfolio-investment">
              Currie + Radium portfolios
              <ArrowUpRight size={14} />
            </a>
            <a href="#contact">
              Contact RoyalSTR
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
        <div className="ss-footer-bottom">
          <span>THE STAY EDIT · BNBManagement.ca</span>
          <p>
            The concept edition. Not an active booking website. Staged
            photography and proposed amenities are illustrative.
          </p>
        </div>
      </footer>
      <div className="ss-mobile-actions">
        <a href="#the-home">
          Explore the home
          <ArrowDown size={15} />
        </a>
        <Link href="/sample-guest-guide">
          <BookOpen size={17} />
          Guest Guide
          <ArrowUpRight size={16} />
        </Link>
      </div>

      {menuOpen && (
        <div className="ss-overlay" onClick={() => setMenuOpen(false)}>
          <nav
            className="ss-modal ss-menu-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Seton menu"
            onClick={event => event.stopPropagation()}
          >
            <div className="ss-modal-bar">
              <span>THE SETON SOCIAL</span>
              <button
                ref={closeButton}
                onClick={() => setMenuOpen(false)}
                aria-label="Close Seton menu"
              >
                <X size={24} />
              </button>
            </div>
            {[
              ["The home", "#the-home"],
              ["The neighbourhood", "#neighbourhood"],
              ["The gallery", "#gallery"],
              ["Contact RoyalSTR", "#contact"],
            ].map(([label, url]) => (
              <a key={label} href={url} onClick={() => setMenuOpen(false)}>
                {label}
                <ArrowUpRight size={22} />
              </a>
            ))}
            <Link href="/sample-guest-guide" className="ss-menu-guide">
              Guest Guide
              <BookOpen size={22} />
            </Link>
            <Link href="/seton-investment-overview">
              Investor edition
              <ArrowUpRight size={22} />
            </Link>
            <a href="/portfolio-investment" onClick={() => setMenuOpen(false)}>
              Currie + Radium portfolios
              <ArrowUpRight size={22} />
            </a>
          </nav>
        </div>
      )}
      {selectedPhoto !== null && (
        <div
          className="ss-overlay ss-photo-overlay"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="ss-modal ss-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="Seton photo gallery"
            onClick={event => event.stopPropagation()}
          >
            <div className="ss-modal-bar">
              <span>
                {selectedPhoto + 1} / {gallery.length} ·{" "}
                {gallery[selectedPhoto].label}
              </span>
              <button
                ref={closeButton}
                onClick={() => setSelectedPhoto(null)}
                aria-label="Close photo gallery"
              >
                <X size={24} />
              </button>
            </div>
            <img
              src={gallery[selectedPhoto].src}
              alt={gallery[selectedPhoto].caption}
            />
            <div className="ss-lightbox-controls">
              <button
                onClick={() =>
                  setSelectedPhoto(
                    (selectedPhoto + gallery.length - 1) % gallery.length
                  )
                }
                aria-label="Previous photo"
              >
                <ArrowLeft size={22} />
              </button>
              <p>{gallery[selectedPhoto].caption}</p>
              <button
                onClick={() =>
                  setSelectedPhoto((selectedPhoto + 1) % gallery.length)
                }
                aria-label="Next photo"
              >
                <ArrowRight size={22} />
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
