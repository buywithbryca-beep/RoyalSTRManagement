import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, FileText } from "lucide-react";
import { Link } from "wouter";
import { setonServiceAssets as media } from "@/lib/setonServiceAssets";
import "./SetonServicesSection.css";

function ServiceStep({
  number,
  label,
  title,
  children,
  className = "",
}: {
  number: string;
  label: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`sv-step ${className}`}
      aria-labelledby={`sv-step-${number}`}
    >
      <span className="sv-step-number" aria-hidden="true">
        {number}
      </span>
      <div className="sv-step-heading">
        <p className="sv-eyebrow">
          <span className="sv-sr-only">Step {number}: </span>
          {label}
        </p>
        <h3 id={`sv-step-${number}`}>{title}</h3>
      </div>
      <div className="sv-step-copy">{children}</div>
    </article>
  );
}

function PhotoExample({
  src,
  alt,
  label,
  caption,
}: {
  src: string;
  alt: string;
  label: string;
  caption: string;
}) {
  return (
    <figure className="sv-photo-example">
      <a
        className="sv-photo-frame"
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`View full-size example: ${label}`}
      >
        <img src={src} alt={alt} loading="lazy" decoding="async" />
      </a>
      <figcaption>
        <strong>{label}</strong>
        <span>{caption}</span>
      </figcaption>
    </figure>
  );
}

function DocumentExample({
  preview,
  href,
  label,
  caption,
}: {
  preview: string;
  href: string;
  label: string;
  caption: string;
}) {
  return (
    <figure className="sv-document-example">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
      >
        <div className="sv-document-frame">
          <img src={preview} alt="" loading="lazy" decoding="async" />
        </div>
        <span className="sv-document-link">
          <FileText size={18} aria-hidden="true" />
          <span>{label}</span>
          <ArrowUpRight size={18} aria-hidden="true" />
        </span>
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export default function SetonServicesSection() {
  return (
    <section id="what-we-do" className="sv-section" aria-labelledby="sv-title">
      <div className="sv-wrap">
        <header className="sv-intro">
          <div className="sv-masthead">
            <p className="sv-eyebrow">
              BNBManagement.ca / The owner’s playbook
            </p>
            <span className="sv-eyebrow">11 steps. One considered plan.</span>
          </div>
          <div className="sv-intro-grid">
            <h2
              id="sv-title"
              className="sv-title"
              aria-label="What we do for you."
            >
              <span>What we</span>
              <span>
                do <em>for you.</em>
              </span>
            </h2>
            <div className="sv-intro-aside">
              <p className="sv-intro-kicker">Beyond the average host.</p>
              <p>
                A memorable stay starts long before the first check in. We help
                you connect the decisions, the details and the daily work into a
                business with a plan.
              </p>
              <a className="sv-text-link" href="#sv-foundations">
                Start with the foundations{" "}
                <ArrowDown size={18} aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="sv-editorial-rule" aria-hidden="true">
            <span>Plan with purpose.</span>
            <span>Host with care.</span>
            <span>Keep improving.</span>
          </div>
        </header>

        <div className="sv-chapter" id="sv-foundations">
          <div className="sv-chapter-heading">
            <p className="sv-eyebrow">01 to 03 / The foundations</p>
            <p>Get ahead of the guesswork.</p>
          </div>
          <ServiceStep number="01" label="Speed" title="Time is money.">
            <p>
              We build a clear roadmap around your goals, timing and property
              fit. Purchases, vendors and launch preparation are sequenced so
              you can avoid weeks of trial and error instead of rushing into the
              next decision.
            </p>
            <p className="sv-note">
              A coordinated process, not a promised launch deadline.
            </p>
            <figure className="sv-planning-image">
              <a
                href={media.planning}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View full-size planning floor plan"
              >
                <img
                  src={media.planning}
                  alt="Floor-plan planning example for a different property, not the Seton layout"
                  width={1130}
                  height={844}
                  loading="lazy"
                  decoding="async"
                />
              </a>
              <figcaption>
                Floor plan planning example · Not the Seton layout.
              </figcaption>
            </figure>
          </ServiceStep>
          <ServiceStep
            number="02"
            label="Prepare"
            title="Business licence + fire escape plan."
          >
            <p>
              We help with the licence application, eligibility and bylaw
              checks, condo rules and insurance considerations. We also help
              prepare a safety plan for your property. The right questions come
              before the shopping list; approvals remain with the relevant
              authorities.
            </p>
            <details open className="sv-supporting-documents">
              <summary>
                See licence + fire plan examples{" "}
                <span aria-hidden="true">+</span>
              </summary>
              <div className="sv-document-grid">
                <figure className="sv-document-example">
                  <a
                    href={media.licence}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="View licence example from another Calgary property"
                  >
                    <div className="sv-document-frame">
                      <img
                        src={media.licence}
                        alt="Business licence example from another Calgary property"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <span className="sv-document-link">
                      <FileText size={18} aria-hidden="true" />
                      <span>View licence example</span>
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </span>
                  </a>
                  <figcaption>
                    Licence example · another Calgary property, not a Seton
                    approval.
                  </figcaption>
                </figure>
                <DocumentExample
                  preview={media.firePlanPreview}
                  href={media.firePlanPdf}
                  label="View example fire escape plan (PDF)"
                  caption="Example from another property. Not a Seton safety plan or Seton guest instructions."
                />
              </div>
            </details>
          </ServiceStep>
          <ServiceStep
            number="03"
            label="Budget"
            title="Furniture costs without wasted spend."
          >
            <p>
              Budgets for each room make the priorities clear. We focus on
              durable essentials, then choose the standout pieces worth making
              room for. The aim is a complete, considered setup rather than a
              collection of unnecessary purchases.
            </p>
            <figure className="sv-furniture-example">
              <a
                href={media.furnitureEstimator}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View full-size furniture cost estimator example"
              >
                <img
                  src={media.furnitureEstimator}
                  alt="Furniture cost estimator example for 128 Harvest Oak Way"
                  loading="lazy"
                  decoding="async"
                />
              </a>
              <figcaption>
                <strong>View full size furniture cost estimator example</strong>
                <span>
                  Furniture cost estimator example · 128 Harvest Oak Way.
                  Separate project, not a Seton quote or budget.
                </span>
              </figcaption>
            </figure>
          </ServiceStep>
        </div>

        <div className="sv-chapter">
          <div className="sv-chapter-heading">
            <p className="sv-eyebrow">04 to 06 / The guest experience</p>
            <p>Thoughtful details. Better hosting.</p>
          </div>
          <ServiceStep
            number="04"
            label="Design"
            title="Design, sourcing + setup."
          >
            <p>
              We bring together a layout designed for guests, cohesive
              furnishings and practical sourcing. From room flow to the
              finishing touches, the goal is a welcoming space that works for
              guests and is ready for its close up.
            </p>
            <div className="sv-design-example">
              <PhotoExample
                src={media.living}
                alt="Living room design example from a separate project, not The Seton Social"
                label="A cohesive living space"
                caption="Design example · separate project, not The Seton Social."
              />
            </div>
          </ServiceStep>
          <ServiceStep
            number="05"
            label="Equip"
            title="The list, not the guesswork."
          >
            <p>
              A practical purchase and inventory checklist covers the everyday
              things that make a stay work. We tailor it to the property and
              confirm suitable safety essentials against applicable
              requirements.
            </p>
            <ul
              className="sv-inventory"
              aria-label="Example purchase and inventory checklist"
            >
              <li>Beds + linens</li>
              <li>Kitchenware</li>
              <li>Bathroom supplies</li>
              <li>Cleaning stock</li>
              <li>Approved safety essentials</li>
            </ul>
          </ServiceStep>
          <ServiceStep
            number="06"
            label="Host"
            title="Guest service from check in to check out."
          >
            <p>
              Guest messaging software, a custom welcome guide and visual
              arrival and checkout instructions help guests feel informed. Local
              recommendations add a personal touch, with communication
              throughout the stay.
            </p>
            <Link href="/sample-guest-guide" className="sv-button">
              Open your custom guest app{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <p className="sv-note">
              Explore the sample guide; a live guide is tailored to your
              property.
            </p>
          </ServiceStep>
        </div>

        <div className="sv-chapter sv-standout-chapter">
          <div className="sv-chapter-heading">
            <p className="sv-eyebrow">07 / The memorable difference</p>
            <p>Give your place a point of view.</p>
          </div>
          <ServiceStep
            number="07"
            label="Stand out"
            title="We use our creativity to make your place unique."
          >
            <p>
              We bring creative ideas to your space through distinctive design,
              thoughtful details and a standout feature that fits your guests
              and your budget.
            </p>
            <p className="sv-note">
              The photos below are examples from other properties, not existing
              or proposed Seton amenities. They illustrate possibilities, not a
              promise of bookings or additional revenue.
            </p>
          </ServiceStep>
          <div
            className="sv-proof-spread"
            role="group"
            aria-labelledby="sv-outdoor-title"
          >
            <div className="sv-proof-heading">
              <h4 id="sv-outdoor-title">An outdoor space, reconsidered.</h4>
              <p>The same separate project, before and after.</p>
            </div>
            <div className="sv-proof-pair">
              <PhotoExample
                src={media.before}
                alt="Outdoor space before transformation at another project, not Seton"
                label="Before / The starting point"
                caption="Outdoor before example · another project, not Seton."
              />
              <PhotoExample
                src={media.after}
                alt="Outdoor space after transformation at the same other project, not Seton"
                label="After / A new perspective"
                caption="Outdoor after example · the same other project, not Seton."
              />
            </div>
          </div>
          <div
            className="sv-feature-spread"
            role="group"
            aria-labelledby="sv-features-title"
          >
            <div className="sv-proof-heading">
              <h4 id="sv-features-title">
                Different guests. Different drawcards.
              </h4>
              <p>Four examples. No single formula for every property.</p>
            </div>
            <div className="sv-feature-grid">
              <PhotoExample
                src={media.tiki}
                alt="Tiki-themed feature example at another property, not Seton"
                label="01 / A little escape"
                caption="Tiki example · another property, not a Seton amenity or proposal."
              />
              <PhotoExample
                src={media.simulator}
                alt="Simulator feature example at another property, not Seton"
                label="02 / Room to play"
                caption="Simulator example · another property, not a Seton amenity or proposal."
              />
              <PhotoExample
                src={media.arcade}
                alt="Arcade feature example at another property, not Seton"
                label="03 / Game on"
                caption="Arcade example · another property, not a Seton amenity or proposal."
              />
              <PhotoExample
                src={media.balcony}
                alt="Balcony setup example at another property, not Seton"
                label="04 / Take it outside"
                caption="Balcony example · another property, not a Seton amenity or proposal."
              />
            </div>
          </div>
        </div>

        <div className="sv-chapter sv-business-chapter">
          <div className="sv-chapter-heading">
            <p className="sv-eyebrow">08 to 11 / The bigger picture</p>
            <p>Launch is a beginning, not the finish line.</p>
          </div>
          <ServiceStep
            number="08"
            label="Launch"
            title="Professional photography. Optimized listings. Marketing."
          >
            <p>
              We coordinate professional photography and bring the listing
              together: clear copy, accurate amenities and a purposeful photo
              order. Marketing across multiple channels puts the presentation to
              work, with a launch plan built around the property and its guests.
            </p>
          </ServiceStep>
          <ServiceStep
            number="09"
            label="Pricing strategy"
            title="Pricing strategy. Not just discounting."
          >
            <p>
              We cut the fluff. We use top level technology to stay on top of
              your pricing, with a strategy behind every rate change, not just
              another discount.
            </p>
            <figure className="sv-pricing-image">
              <a
                href={media.pricingStrategy}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View full-size pricing strategy image"
              >
                <img
                  src={media.pricingStrategy}
                  alt="Illustrative pricing dashboard displayed on a tablet"
                  width={2048}
                  height={1172}
                  loading="lazy"
                  decoding="async"
                />
              </a>
              <figcaption>Pricing dashboard illustration.</figcaption>
            </figure>
          </ServiceStep>
          <ServiceStep
            number="10"
            label="Grow"
            title="Next level, not just property management."
            className="sv-grow-step"
          >
            <p>
              Your own custom property website for direct bookings and a custom
              guest app can sit alongside the ongoing hosting operation. The
              service scope can include cleaning schedules, booking calendar
              coordination, guest communication, performance reporting and
              ongoing improvements.
            </p>
            <Link href="/seton-social" className="sv-text-link">
              See the custom website sample{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <p className="sv-note">
              These are service scope examples, confirmed in your agreement. The
              sample is a presentation, not a claim that it accepts bookings or
              has these automation features implemented.
            </p>
            <div className="sv-results-examples">
              <h4>Listing + guest feedback examples</h4>
              <p className="sv-note">
                Examples from another property, not Seton ratings or pricing
                results.
              </p>
              <div className="sv-results-grid">
                {[
                  {
                    src: media.listingRecognition,
                    width: 836,
                    height: 840,
                    label: "Listing example",
                    alt: "Owner-supplied listing collage showing guest recognition at another property",
                  },
                  {
                    src: media.guestFeedback,
                    width: 1648,
                    height: 1678,
                    label: "Guest feedback",
                    alt: "Owner-supplied guest rating and review screenshot from another property, not Seton",
                  },
                ].map(example => (
                  <figure className="sv-results-image" key={example.src}>
                    <a
                      href={example.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View full-size ${example.label.toLowerCase()}`}
                    >
                      <div className="sv-results-frame">
                        <img
                          src={example.src}
                          alt={example.alt}
                          width={example.width}
                          height={example.height}
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                      <span className="sv-results-link">
                        {example.label} · View full size
                        <ArrowUpRight size={17} aria-hidden="true" />
                      </span>
                    </a>
                  </figure>
                ))}
              </div>
            </div>
          </ServiceStep>
          <div className="sv-growth-statement">
            <p className="sv-eyebrow">The ambition behind the details</p>
            <p className="sv-growth-title">
              Our goal is to
              <br />
              grow <em>your business.</em>
            </p>
            <ArrowUpRight
              className="sv-growth-arrow"
              strokeWidth={1.25}
              aria-hidden="true"
            />
          </div>
          <ServiceStep
            number="11"
            label="Think long term"
            title="Your licensed REALTORS®. Your long term plan."
          >
            <p>
              As licensed Calgary REALTORS® with active short term rental
              experience, we look beyond the next reservation. Location, demand,
              regulatory fit and resale considerations all belong in the
              conversation.
            </p>
            <p>
              We consider property market value and, separately, STR business
              value. Documented performance, a recognizable brand and a
              considered guest experience can help inform prospective buyer
              appeal without treating a business premium as automatic.
            </p>
            <figure className="sv-realtor-image">
              <a
                href={media.realtor}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View full-size long-term real estate image"
              >
                <img
                  src={media.realtor}
                  alt="Real estate professional beside a SOLD sign in a bright living space"
                  width={2048}
                  height={1093}
                  loading="lazy"
                  decoding="async"
                />
              </a>
            </figure>
            <div
              className="sv-value-lenses"
              role="group"
              aria-label="Property market value plus STR business value: two separate assessment lenses"
            >
              <div>
                <span className="sv-eyebrow">Assessment lens 01</span>
                <strong>
                  Property
                  <br />
                  market value
                </strong>
              </div>
              <span className="sv-value-plus" aria-hidden="true">
                +
              </span>
              <div>
                <span className="sv-eyebrow">Assessment lens 02</span>
                <strong>
                  STR
                  <br />
                  business value
                </strong>
              </div>
            </div>
            <p className="sv-note">
              Business value is assessed separately and depends on documented
              earnings, transferability, buyer demand and applicable approvals.
              No automatic premium is assumed.
            </p>
          </ServiceStep>
        </div>

        <footer className="sv-closing">
          <div>
            <p className="sv-eyebrow">
              A clear plan starts with a conversation.
            </p>
            <p className="sv-scope-note">
              Work, fees and third party costs are agreed before proceeding.
              Revenue, growth and approvals are not guaranteed.
            </p>
          </div>
          <a
            className="sv-button"
            href="https://bnbmanagement.ca/how-it-works"
            target="_blank"
            rel="noopener noreferrer"
          >
            Explore our full process{" "}
            <ArrowUpRight size={19} aria-hidden="true" />
          </a>
        </footer>
      </div>
    </section>
  );
}
