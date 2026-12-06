/**
 * CalgaryGuestAccessBridge — refined public handoff for registered Currie guests.
 * Design reminder: Currie editorial modernism uses #211D1A, #B55432, and #F4EFE8.
 * A thin sienna rule and chalk-framed property photo turn a practical link into a story beat.
 */
import { ArrowUpRight, KeyRound, LockKeyhole } from "lucide-react";
import { calgaryHeroPhotos } from "@/lib/calgaryData";

export default function CalgaryGuestAccessBridge() {
  return (
    <section className="bg-[#211D1A] px-5 py-14 sm:px-8 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
        <div className="relative mx-auto w-full max-w-sm lg:mx-0">
          <div className="absolute -left-3 -top-3 h-16 w-16 border-l border-t border-[#B55432] sm:-left-5 sm:-top-5" />
          <div className="border-[10px] border-[#F4EFE8] shadow-[16px_16px_0_#B55432]">
            <img
              src={calgaryHeroPhotos[2]}
              alt="Quiet living space at the Currie condo"
              className="aspect-[4/5] w-full object-cover"
            />
          </div>
          <p className="mt-7 pl-1 text-sm leading-relaxed text-[#F4EFE8]/65" style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}>
            A calm Currie address, with every practical detail ready when you are.
          </p>
        </div>

        <div className="max-w-2xl">
          <div className="h-px w-16 bg-[#B55432]" />
          <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#B55432]">For Registered Guests</p>
          <h2 className="mt-3 text-4xl font-extrabold leading-[0.98] tracking-[-0.04em] text-[#F4EFE8] sm:text-5xl" style={{ fontFamily: "'Outfit', sans-serif" }}>
            Arrival, already handled.
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[#F4EFE8]/75" style={{ fontFamily: "'Lora', Georgia, serif" }}>
            Booked your Currie stay? Your private guide keeps check in, Wi Fi, parking, garbage, check out, and the illustrated building route in one calm place.
          </p>

          <a
            href="/currie-guest-guide"
            className="mt-8 inline-flex items-center gap-3 bg-[#B55432] px-5 py-4 text-sm font-extrabold text-white transition-colors hover:bg-[#963C21] active:scale-[0.97]"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            <span className="flex h-7 w-7 items-center justify-center border border-white/35"><KeyRound className="h-4 w-4" /></span>
            Guest Sign In
            <ArrowUpRight className="h-4 w-4" />
          </a>

          <div className="mt-6 flex items-start gap-3 border-l border-[#B55432] pl-4 text-sm leading-relaxed text-[#F4EFE8]/55">
            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[#B55432]" />
            <p>Your access code is provided in your reservation message. Guide details remain private until that code is confirmed.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
