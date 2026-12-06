/**
 * Home — 555 West 7th Avenue Penthouse listing page
 * Design: "Ivory & Deep Teal" + FIFA World Cup 2026 theme
 * Sections: Disclaimer → Navbar → Hero → Ticker → Reel → Details → Gallery →
 *           Virtually Staged → FIFA → Booking → Amenities → Contact → Footer
 * Note: OwnerSection removed from public page; owner access at /owner-report (password gated)
 */
import DisclaimerBanner from "@/components/DisclaimerBanner";
import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import TickerTape from "@/components/TickerTape";
import PropertyReel from "@/components/PropertyReel";
import PropertyDetails from "@/components/PropertyDetails";
import PhotoGallery from "@/components/PhotoGallery";
import FifaSection from "@/components/FifaSection";
import BookingWidget from "@/components/BookingWidget";
import NearbyAmenities from "@/components/NearbyAmenities";
import AgentContact from "@/components/AgentContact";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-[oklch(0.97_0.008_85)]">
      <DisclaimerBanner />
      <Navbar />
      <HeroSection />
      <TickerTape />
      <PropertyReel />
      <PropertyDetails />
      <PhotoGallery />
      <FifaSection />
      <BookingWidget />
      <NearbyAmenities />
      <AgentContact />
      <Footer />
    </div>
  );
}
