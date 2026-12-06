/**
 * PropertyDetails — key specs + amenities grid
 * Design: Ivory & Deep Teal · white card frames · gold rule openers
 */
import { motion } from "framer-motion";
import { listing } from "@/lib/listingData";
import {
  Bed, Bath, Maximize, Users, Car, PawPrint, Shirt,
  Waves, CheckCircle2
} from "lucide-react";

const specs = [
  { icon: <Bed className="w-5 h-5" />, label: "Bedrooms", value: `${listing.bedrooms} Bedrooms` },
  { icon: <Bath className="w-5 h-5" />, label: "Bathrooms", value: `${listing.bathrooms} Bathrooms` },
  { icon: <Maximize className="w-5 h-5" />, label: "Size", value: `${listing.sqft.toLocaleString()} sq ft` },
  { icon: <Users className="w-5 h-5" />, label: "Max Guests", value: `Sleeps ${listing.maxGuests}` },
  { icon: <Car className="w-5 h-5" />, label: "Parking", value: listing.parking },
  { icon: <PawPrint className="w-5 h-5" />, label: "Pets", value: listing.pets },
  { icon: <Shirt className="w-5 h-5" />, label: "Laundry", value: listing.laundry },
  { icon: <Waves className="w-5 h-5" />, label: "Terrace", value: listing.terrace },
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.06, duration: 0.55 },
  }),
};

export default function PropertyDetails() {
  return (
    <section id="details" className="py-20 bg-[oklch(0.97_0.008_85)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-12"
        >
          <div className="w-12 h-0.5 bg-[oklch(0.74_0.09_78)] mb-4" />
          <h2
            className="text-3xl sm:text-4xl font-extrabold text-[oklch(0.18_0.01_60)] mb-3"
            style={{ fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}
          >
            Property Details
          </h2>
          <p
            className="text-lg text-[oklch(0.52_0.015_60)] lora-italic max-w-xl"
            style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
          >
            A whole-floor penthouse with private elevator entry and panoramic city views.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-12">
          {/* Left: description */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <div className="prose prose-lg max-w-none">
              {listing.description.split("\n\n").map((para, i) => (
                <p
                  key={i}
                  className="text-[oklch(0.28_0.01_60)] leading-relaxed mb-4 text-base"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  {para}
                </p>
              ))}
            </div>

            {/* Floor / Building highlight */}
            <div className="mt-6 p-4 bg-[oklch(0.88_0.04_200)] rounded border-l-4 border-[oklch(0.32_0.07_200)]">
              <p className="text-sm font-semibold text-[oklch(0.32_0.07_200)]">
                📍 {listing.floor} · {listing.address}, {listing.neighbourhood}, {listing.city}
              </p>
            </div>
          </motion.div>

          {/* Right: specs grid */}
          <div>
            <div className="grid grid-cols-2 gap-3">
              {specs.map((spec, i) => (
                <motion.div
                  key={spec.label}
                  custom={i}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  className="bg-white rounded border border-[oklch(0.88_0.01_80)] p-4 shadow-sm"
                >
                  <div className="flex items-center gap-2 text-[oklch(0.32_0.07_200)] mb-1">
                    {spec.icon}
                    <span className="text-xs font-bold uppercase tracking-wider text-[oklch(0.52_0.015_60)]">
                      {spec.label}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[oklch(0.18_0.01_60)]">{spec.value}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* Amenities */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-16"
        >
          <div className="w-12 h-0.5 bg-[oklch(0.74_0.09_78)] mb-4" />
          <h3
            className="text-2xl font-bold text-[oklch(0.18_0.01_60)] mb-6"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Amenities & Features
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {listing.amenities.map((amenity, i) => (
              <motion.div
                key={amenity}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                className="flex items-center gap-2 text-sm text-[oklch(0.28_0.01_60)]"
              >
                <CheckCircle2 className="w-4 h-4 text-[oklch(0.32_0.07_200)] shrink-0" />
                {amenity}
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
