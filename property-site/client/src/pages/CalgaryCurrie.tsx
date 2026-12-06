/**
 * CalgaryCurrie — RoyalSTR Calgary Currie listing landing page
 * Route: /calgary-currie
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * No dashes or hyphens in any visible text
 */
import { useRouteMetadata } from "@/hooks/useRouteMetadata";
import CalgaryDisclaimer from "@/components/calgary/CalgaryDisclaimer";
import CalgaryNavbar from "@/components/calgary/CalgaryNavbar";
import CalgaryHero from "@/components/calgary/CalgaryHero";
import CalgaryTicker from "@/components/calgary/CalgaryTicker";
import CalgaryReel from "@/components/calgary/CalgaryReel";
import CalgaryDetails from "@/components/calgary/CalgaryDetails";
import CalgaryGallery from "@/components/calgary/CalgaryGallery";
import CalgaryAmenities from "@/components/calgary/CalgaryAmenities";
import CalgaryFAQ from "@/components/calgary/CalgaryFAQ";
import CalgaryGuestAccessBridge from "@/components/calgary/CalgaryGuestAccessBridge";
import CalgaryContact from "@/components/calgary/CalgaryContact";
import CalgaryFooter from "@/components/calgary/CalgaryFooter";

const CURRIE_PREVIEW_IMAGE = "https://premiumstays.vip/manus-storage/currie-neighbourhood-preview_47e1d179.jpg";
const CURRIE_METADATA = {
  title: "Striking Inner City Condo | Near Stampede & Downtown Calgary",
  description: "Experience a striking urban retreat in Currie, Calgary. Air conditioning, secure parking, intentional design, and easy access to downtown Calgary.",
  url: "https://premiumstays.vip/calgary-currie",
  ogTitle: "Striking Inner City Condo | Near Stampede & Downtown Calgary",
  ogDescription: "Stay in Currie with air conditioning, secure parking, intentional design, and easy access to downtown Calgary.",
  image: CURRIE_PREVIEW_IMAGE,
  twitterTitle: "Striking Inner City Condo | RoyalSTR",
  twitterDescription: "A considered Currie stay with air conditioning, secure parking, and easy downtown access.",
};

export default function CalgaryCurrie() {
  useRouteMetadata(CURRIE_METADATA);
  return (
    <div className="calgary-editorial min-h-screen" style={{ background: "#F4EFE8" }}>
      <CalgaryDisclaimer />
      <CalgaryNavbar />
      <CalgaryHero />
      <CalgaryTicker />
      <CalgaryReel />
      <CalgaryDetails />
      <CalgaryGallery />
      <CalgaryAmenities />
      <CalgaryFAQ />
      <CalgaryGuestAccessBridge />
      <CalgaryContact />
      <CalgaryFooter />
    </div>
  );
}
