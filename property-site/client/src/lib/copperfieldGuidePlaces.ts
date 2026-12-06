import { createClient } from "@supabase/supabase-js";
import {
  copperfieldGuestGuide,
  type CopperfieldFavourite,
} from "@/lib/copperfieldGuestGuideData";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const hasCopperfieldGuideBackend = Boolean(
  supabaseUrl && supabasePublishableKey
);

export const copperfieldSupabase = hasCopperfieldGuideBackend
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export type CopperfieldGuideCollection = "favourites" | "explore";

export const copperfieldCollectionDetails: Record<
  CopperfieldGuideCollection,
  { label: string; table: string; guestLabel: string }
> = {
  favourites: {
    label: "Our Favourites",
    table: "copperfield_guide_places",
    guestLabel: "Our Favourites",
  },
  explore: {
    label: "Explore",
    table: "copperfield_guide_explore_places",
    guestLabel: "Explore",
  },
};

export type CopperfieldGuidePlace = {
  id: string;
  name: string;
  category: string;
  blurb: string;
  website: string;
  image_url: string;
  secondary_image_url?: string;
  secondary_image_caption?: string;
  display_order: number;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
};

export function fallbackCopperfieldPlaces(
  collection: CopperfieldGuideCollection = "favourites"
): CopperfieldGuidePlace[] {
  const source =
    collection === "explore"
      ? copperfieldGuestGuide.explore
      : copperfieldGuestGuide.favourites;
  return source.map((place, index) => ({
    id: `fallback-${collection}-${index}`,
    name: place.name,
    category: place.category,
    blurb: place.blurb,
    website: place.website,
    image_url: place.image,
    secondary_image_url: place.secondaryImage ?? "",
    secondary_image_caption: place.secondaryImageCaption ?? "",
    display_order: index + 1,
    is_published: true,
  }));
}

export function placeToFavourite(
  place: CopperfieldGuidePlace
): CopperfieldFavourite {
  return {
    name: place.name,
    category: place.category,
    blurb: place.blurb,
    website: place.website,
    image: place.image_url,
    secondaryImage: place.secondary_image_url,
    secondaryImageCaption: place.secondary_image_caption,
  };
}

export async function getPublishedCopperfieldPlaces(
  collection: CopperfieldGuideCollection = "favourites"
): Promise<CopperfieldGuidePlace[] | null> {
  if (!copperfieldSupabase) return null;
  const table = copperfieldCollectionDetails[collection].table;
  const { data, error } = await copperfieldSupabase
    .from(table)
    .select(
      "id, name, category, blurb, website, image_url, secondary_image_url, secondary_image_caption, display_order, is_published, created_at, updated_at"
    )
    .eq("is_published", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    // Until the corresponding owner migration is applied, the guest guide
    // remains available using the versioned fallback content.
    return null;
  }

  return data as CopperfieldGuidePlace[];
}

export function normaliseWebsite(value: string) {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}
