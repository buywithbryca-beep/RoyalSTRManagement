/**
 * calgaryData.ts — RoyalSTR Calgary Currie listing data
 * Design: Chalk White + Charcoal + Burnt Sienna (Editorial Modernism)
 * All image URLs are CDN paths from manus-upload-file --webdev
 * No dashes or hyphens in any user-visible text
 *
 * Photo groupings — exact mapping confirmed by owner:
 * Living Room:          6, 7, 8, 9
 * Kitchen:              10, 11, 12, 13, 14
 * Coffee Station:       16
 * Welcome Snacks:       15
 * Bedroom 1:            18, 19, 20, 21
 * Bedroom 2:            22
 * Bathroom:             23, 24, 25, 26
 * Balcony:              27, 28, 29
 * Exterior / Building:  35, 36, 37, 38
 * Nearby — Veranda at The Stables (across the street): 39, 40, 41
 * Nearby — Marda Loop and Garrison Woods (5 min):      42, 43, 44, 45, 46, 47, 48
 * Nearby — Military Museums:                           49
 */

// ─── Shorthand helper ────────────────────────────────────────────────────────
const cdn = (name: string) => `/manus-storage/${name}`;

// ─── Interior Tour — grouped by room ─────────────────────────────────────────
export type RoomGroup = {
  room: string;
  label?: string;
  photos: string[];
};

export const calgaryInteriorGroups: RoomGroup[] = [
  {
    room: "Living Room",
    label: "75 Inch Smart TV · Bose Soundbar · Air Conditioning",
    photos: [
      cdn("6_02_d705abeb.webp"),
      cdn("7_dsc04977_78f6dde0.webp"),
      cdn("8_01_2512159f.webp"),
      cdn("9_dsc05067_fe5e3d81.webp"),
    ],
  },
  {
    room: "Kitchen",
    label: "Fully Equipped · Electric Stove · Full Size Appliances",
    photos: [
      cdn("10_dsc04932_7877ebcf.webp"),
      cdn("11_dsc04938_19e57030.webp"),
      cdn("12_dsc04935_cf79374a.webp"),
      cdn("13_dsc04983_5567cf68.webp"),
      cdn("14_dsc04986_1de52f10.webp"),
    ],
  },
  {
    room: "Coffee Station",
    label: "Nespresso and Keurig · Your Choice Every Morning",
    photos: [
      cdn("16_dsc05064_8ae420da.webp"),
    ],
  },
  {
    room: "Welcome Snacks",
    label: "Complimentary Snacks to Help You Settle In",
    photos: [
      cdn("15_dsc04980_453b30aa.webp"),
    ],
  },
  {
    room: "Bedroom 1",
    label: "Queen Bed · Blackout Curtains · Dedicated Closet",
    photos: [
      cdn("18_dsc04923_8dc7d6ab.webp"),
      cdn("19_dsc04968_3116baab.webp"),
      cdn("20_dsc04992_715bf391.webp"),
      cdn("21_dsc05070_340b1cce.webp"),
    ],
  },
  {
    room: "Bedroom 2",
    label: "Twin Bed with Pull Out Trundle · Flexible for Guests",
    photos: [
      cdn("22_dsc04944_99af4981.webp"),
    ],
  },
  {
    room: "Bathroom",
    label: "Bathtub · Shower · Hair Dryer · Toiletries Provided",
    photos: [
      cdn("23_dsc04947_7952dd22.webp"),
      cdn("24_dsc04995_9414f3ca.webp"),
      cdn("25_dsc05022_5eb159f7.webp"),
      cdn("26_dsc05007_2e1a3588.webp"),
    ],
  },
  {
    room: "Balcony",
    label: "Private Outdoor Space · Morning Coffee or Evening Drinks",
    photos: [
      cdn("27_dsc04974_b9ec6b92.webp"),
      cdn("28_dsc05058_af3b2dc5.webp"),
      cdn("29_dsc05073_777f6fd4.webp"),
    ],
  },
];

// ─── Neighbourhood Explore — grouped by destination ──────────────────────────
export type NeighbourhoodGroup = {
  name: string;
  label: string;
  distance: string;
  photos: string[];
};

export const calgaryNeighbourhoodGroups: NeighbourhoodGroup[] = [
  {
    name: "Building Exterior",
    label: "370 Dieppe Drive SW · Currie Community",
    distance: "Home",
    photos: [
      cdn("35_dsc05113_3600df51.webp"),
      cdn("36_dsc05134_171a8557.webp"),
      cdn("37_dsc05107_c65eedfb.webp"),
      cdn("38_dsc05110_61031d6e.webp"),
    ],
  },
  {
    name: "Veranda at The Stables",
    label: "Craft Brewery and Patio · Literally Across the Street",
    distance: "Steps Away",
    photos: [
      cdn("39_dsc05116_d34a2f13.webp"),
      cdn("40_dsc05119_778ae775.webp"),
      cdn("41_dsc05122_93ddd7fb.webp"),
    ],
  },
  {
    name: "Marda Loop and Garrison Woods",
    label: "Boutique Shops · Restaurants · Parks · 5 Minute Drive",
    distance: "5 Min Drive",
    photos: [
      cdn("42_dsc04856_d101f7be.webp"),
      cdn("43_dsc04862_6c10206e.webp"),
      cdn("44_dsc04844_7c4dfe27.webp"),
      cdn("45_dsc04847_28aaf71e.webp"),
      cdn("46_dsc04850_2a1e74d8.webp"),
      cdn("47_dsc04859_87b8aa85.webp"),
      cdn("48_dsc04865_432d9dfd.webp"),
    ],
  },
  {
    name: "The Military Museums",
    label: "Canada's Largest Military Museum · Free Admission",
    distance: "5 Min Walk",
    photos: [
      cdn("49_dsc04871_7a2c3c43.webp"),
    ],
  },
];

// Keep flat array for backward compat with any component that still uses it
export const calgaryNeighbourhoodPhotos: string[] = [
  cdn("35_dsc05113_3600df51.webp"),
  cdn("36_dsc05134_171a8557.webp"),
  cdn("37_dsc05107_c65eedfb.webp"),
  cdn("38_dsc05110_61031d6e.webp"),
  cdn("39_dsc05116_d34a2f13.webp"),
  cdn("40_dsc05119_778ae775.webp"),
  cdn("41_dsc05122_93ddd7fb.webp"),
  cdn("42_dsc04856_d101f7be.webp"),
  cdn("43_dsc04862_6c10206e.webp"),
  cdn("44_dsc04844_7c4dfe27.webp"),
  cdn("45_dsc04847_28aaf71e.webp"),
  cdn("46_dsc04850_2a1e74d8.webp"),
  cdn("47_dsc04859_87b8aa85.webp"),
  cdn("48_dsc04865_432d9dfd.webp"),
  cdn("49_dsc04871_7a2c3c43.webp"),
];

// ─── Hero slideshow (best interior shots) ────────────────────────────────────
export const calgaryHeroPhotos: string[] = [
  cdn("6_02_d705abeb.webp"),          // Living room with 75" TV
  cdn("10_dsc04932_7877ebcf.webp"),   // Kitchen island with gold pendants
  cdn("18_dsc04923_8dc7d6ab.webp"),   // Bedroom 1
  cdn("27_dsc04974_b9ec6b92.webp"),   // Balcony
  cdn("8_01_2512159f.webp"),          // Living room sofa angle
  cdn("12_dsc04935_cf79374a.webp"),   // Kitchen stove and marble backsplash
];

// ─── Reel photos (16:9 cinematic, building exterior first then best interiors) ─
export const calgaryReelPhotos: string[] = [
  cdn("31_370_dieppe_drive_sw_calgary_ab_t3e_0e6_canada_192824b4-b9ce-4051-3734-08deb7f512b9_001(2)_ecb3ad4f.webp"),
  cdn("6_02_d705abeb.webp"),
  cdn("10_dsc04932_7877ebcf.webp"),
  cdn("18_dsc04923_8dc7d6ab.webp"),
  cdn("27_dsc04974_b9ec6b92.webp"),
  cdn("12_dsc04935_cf79374a.webp"),
  cdn("8_01_2512159f.webp"),
  cdn("39_dsc05116_d34a2f13.webp"),
  cdn("35_dsc05113_3600df51.webp"),
];

// ─── All interior photos flat (for lightbox continuity) ──────────────────────
export const calgaryGalleryPhotos: string[] = [
  // Living Room
  cdn("6_02_d705abeb.webp"),
  cdn("7_dsc04977_78f6dde0.webp"),
  cdn("8_01_2512159f.webp"),
  cdn("9_dsc05067_fe5e3d81.webp"),
  // Kitchen
  cdn("10_dsc04932_7877ebcf.webp"),
  cdn("11_dsc04938_19e57030.webp"),
  cdn("12_dsc04935_cf79374a.webp"),
  cdn("13_dsc04983_5567cf68.webp"),
  cdn("14_dsc04986_1de52f10.webp"),
  // Coffee Station
  cdn("16_dsc05064_8ae420da.webp"),
  // Welcome Snacks
  cdn("15_dsc04980_453b30aa.webp"),
  // Bedroom 1
  cdn("18_dsc04923_8dc7d6ab.webp"),
  cdn("19_dsc04968_3116baab.webp"),
  cdn("20_dsc04992_715bf391.webp"),
  cdn("21_dsc05070_340b1cce.webp"),
  // Bedroom 2
  cdn("22_dsc04944_99af4981.webp"),
  // Bathroom
  cdn("23_dsc04947_7952dd22.webp"),
  cdn("24_dsc04995_9414f3ca.webp"),
  cdn("25_dsc05022_5eb159f7.webp"),
  cdn("26_dsc05007_2e1a3588.webp"),
  // Balcony
  cdn("27_dsc04974_b9ec6b92.webp"),
  cdn("28_dsc05058_af3b2dc5.webp"),
  cdn("29_dsc05073_777f6fd4.webp"),
];

// ─── Listing details ──────────────────────────────────────────────────────────
export const calgaryListing = {
  title: "Striking Inner City Condo",
  tagline: "AC, Parking, 9 minutes to Downtown",
  address: "370 Dieppe Drive SW",
  neighbourhood: "Currie, Calgary",
  city: "Calgary, Alberta",
  airbnbUrl: "https://www.airbnb.ca/rooms/1710667113351696863?guests=1&adults=1&s=67&unique_share_id=f3dc21a4-788b-41ab-94dd-eef69b7c0f57",
  bedrooms: 2,
  bathrooms: 1,
  guests: 3,
  beds: "1 queen bed plus 1 twin in den",
  sqft: null,
  registration: "BL303435",
  checkIn: "After 4:00 PM",
  checkOut: "Before 11:00 AM",
  perks: [],
  description: `Designed for the discerning traveler, this modern 1 bedroom plus den condo in Calgary's award winning Currie community delivers air conditioning, a private balcony, secure underground parking, a contemporary kitchen, and fast WiFi.

The primary bedroom features a queen bed. The den includes a twin bed for an additional guest. The open concept living area offers a 75 inch Smart TV with Apple TV, Netflix, and Amazon Prime Video, a Bose soundbar, and comfortable seating. Guests also enjoy a fully equipped kitchen with Nespresso and Keurig coffee, in suite laundry, and a private balcony furnished for morning coffee or evening unwinding.`,
  amenities: [
    "Air conditioning",
    "Private balcony",
    "Secure underground parking",
    "75 inch Smart TV",
    "Apple TV, Netflix, Amazon Prime Video",
    "Bose soundbar",
    "Fast WiFi",
    "Fully equipped kitchen",
    "Electric stove and full size appliances",
    "Nespresso and Keurig coffee",
    "Complimentary snacks",
    "In suite laundry",
    "Self check in via lockbox",
    "Carbon monoxide alarm",
    "Smoke alarm",
    "Queen bed in primary bedroom",
    "Twin bed in den",
    "Cookware, dishes and utensils",
    "Kitchen essentials",
  ],
  houseRules: [
    "No parties or events",
    "No smoking",
    "No pets",
    "Quiet hours observed",
    "Registered guests only",
    "Garage fob must be returned before departure",
  ],
};

// ─── Nearby attractions ───────────────────────────────────────────────────────
export const calgaryAmenities = [
  { name: "Downtown Calgary", distance: "9 min", icon: "🏙️", category: "City" },
  { name: "Marda Loop", distance: "8 min", icon: "🛍️", category: "Shopping" },
  { name: "Veranda at The Stables Brewery", distance: "Steps away", icon: "🍺", category: "Dining" },
  { name: "The Military Museums", distance: "5 min", icon: "🏛️", category: "Culture" },
  { name: "Wild Rose Brewery", distance: "5 min", icon: "🍻", category: "Dining" },
  { name: "Lakeview Golf Course", distance: "8 min", icon: "⛳", category: "Recreation" },
  { name: "Glenmore Reservoir and Pathways", distance: "10 min", icon: "🚴", category: "Nature" },
  { name: "Sandy Beach Park", distance: "10 min", icon: "🏖️", category: "Nature" },
  { name: "Fish Creek Provincial Park", distance: "14 min", icon: "🌲", category: "Nature" },
  { name: "Mount Royal University", distance: "5 min", icon: "🎓", category: "Education" },
  { name: "Canmore", distance: "50 min", icon: "⛰️", category: "Day Trip" },
];

// ─── Ticker tape items ────────────────────────────────────────────────────────
export const calgaryTickerItems: string[] = [
  "Currie Community",
  "Private Balcony",
  "Secure Underground Parking",
  "75 Inch Smart TV",
  "Bose Soundbar",
  "Air Conditioning",
  "Self Check In",
  "Nespresso and Keurig",
  "Steps to Brewery",
  "In Suite Laundry",
  "Fast WiFi",
  "Queen Bed Plus Den",
  "370 Dieppe Drive SW",
];
