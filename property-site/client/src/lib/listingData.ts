/**
 * LISTING DATA — 555 West 7th Avenue, Penthouse
 * Design: "Ivory & Deep Teal" + FIFA World Cup 2026 theme
 * All image URLs reference the webdev CDN via /manus-storage/ proxy
 */

export const listing = {
  address: "555 West 7th Avenue",
  unit: "Penthouse",
  city: "Vancouver",
  province: "BC",
  postalCode: "V5Z 1B4",
  neighbourhood: "Fairview",
  tagline: "A whole floor penthouse above the city. Steps from the stadium.",
  description: `This extraordinary penthouse occupies the entire 8th floor of a newer Fairview building, offering sweeping north facing views of Downtown Vancouver and the North Shore Mountains. The lobby elevator opens directly into the suite, delivering a true luxury arrival experience every time.

At 1,900 square feet, the suite features 4 bedrooms, 3 bathrooms, a large terrace, and multiple living areas, all outfitted with brand new modern furnishings. The layout is ideal for families, executive travellers, or groups seeking an extended stay in one of Canada's most vibrant cities.

One block from the Olympic Village SkyTrain station, the suite provides direct access to the airport, downtown, and all of Metro Vancouver. Save On Foods and Canadian Tire are steps away for everyday convenience.`,
  price: "Contact for Pricing",
  bedrooms: 4,
  bathrooms: 3,
  sqft: 1900,
  maxGuests: 8,
  floor: "8th Floor, Entire Floor",
  parking: "1 Assigned Stall",
  pets: "Dogs and Cats Welcome",
  furnished: "Fully Furnished",
  laundry: "In Suite Laundry",
  elevator: "Private Elevator Entry",
  terrace: "Large Terrace with City and Mountain Views",

  amenities: [
    "Private Elevator Entry",
    "Large Terrace",
    "City and Mountain Views",
    "Fully Furnished",
    "In Suite Laundry",
    "Assigned Parking",
    "Air Conditioning",
    "Central Heat",
    "Hardwood Floors",
    "High Ceilings",
    "Fireplace",
    "Dishwasher",
    "Walk In Closets",
    "Ceiling Fan",
    "Balcony and Deck",
    "Garden Access",
    "Concierge Service",
    "Controlled Access",
    "Elevator",
    "Roof Deck",
    "Residents Lounge",
    "Business Center",
    "On Site Management",
    "Package Service",
    "Wheelchair Accessible",
    "Storage",
    "Pet Friendly",
  ],

  nearbyPOI: [
    { name: "Olympic Village SkyTrain", distance: "1 block", icon: "train", category: "Transit" },
    { name: "BC Place Stadium", distance: "12 min walk", icon: "stadium", category: "FIFA Venue" },
    { name: "Save On Foods", distance: "1 block", icon: "shopping", category: "Grocery" },
    { name: "Canadian Tire", distance: "1 block", icon: "store", category: "Retail" },
    { name: "False Creek Seawall", distance: "5 min walk", icon: "water", category: "Recreation" },
    { name: "Granville Island", distance: "10 min walk", icon: "market", category: "Culture" },
    { name: "Vancouver General Hospital", distance: "8 min walk", icon: "hospital", category: "Medical" },
    { name: "Cambie Village", distance: "5 min walk", icon: "coffee", category: "Dining and Shops" },
    { name: "YVR Airport via SkyTrain", distance: "25 min", icon: "plane", category: "Transit" },
    { name: "Downtown Vancouver", distance: "10 min", icon: "city", category: "District" },
  ],

  agent: {
    name: "Bryan Panganiban",
    title: "REALTOR®",
    brokerage: "bnbmanagement.ca",
    email: "buywithbry.ca@gmail.com",
    website: "https://bnbmanagement.ca",
    phone: "Contact via email",
    bio: "Bryan specializes in premium short term rental management and real estate in Metro Vancouver. With deep expertise in the FIFA World Cup 2026 hosting opportunity, he helps property owners maximize returns while maintaining full compliance.",
  },

  fifa: {
    eventWindow: "June 12 to July 7, 2026",
    nights: 26,
    matches: 7,
    grossRevenue: "$40,000 to $60,000",
    ownerPayout: "$28,000 to $41,000",
    peakNightly: "$2,500 to $4,000",
    canadaMatchDates: ["June 18", "June 24"],
    matchDates: ["June 12", "June 18", "June 24", "July 2", "July 7"],
    venue: "BC Place Stadium",
    distanceToVenue: "12 min walk",
    tiers: [
      {
        label: "Marquee Nights",
        desc: "Canada games June 18 and June 24, plus adjacent weekends",
        rate: "$2,500 to $4,000",
        highlight: true,
      },
      {
        label: "Other Match Nights",
        desc: "Opener and the July 2 and July 7 knockout dates",
        rate: "$1,800 to $2,800",
        highlight: false,
      },
      {
        label: "Shoulder Nights",
        desc: "Non match nights inside the tournament window",
        rate: "$1,000 to $1,500",
        highlight: false,
      },
    ],
  },
};

// All CDN URLs — /manus-storage/ proxy works in both dev and production
export const heroImages = [
  "/manus-storage/HeroImage_9bbc5fc5.webp",
  "/manus-storage/HeroImage2_eed00119.webp",
  "/manus-storage/HeroImage3_506f1831.webp",
  "/manus-storage/HeroImage4_4e3fbc7c.webp",
];

export const vancouverView = "/manus-storage/VancouverView_6014f659.png";

// Gallery photos — real property shots (not virtually staged)
export const galleryPhotos = [
  "/manus-storage/1280x960(6)_a30c92bf.webp",
  "/manus-storage/1280x960(7)_3ee07503.webp",
  "/manus-storage/1280x960(8)_b4591659.webp",
  "/manus-storage/1280x960(9)_b07b25bc.webp",
  "/manus-storage/1280x960(10)_2e182fd1.webp",
  "/manus-storage/1280x960(11)_0ec7e6dc.webp",
  "/manus-storage/1280x960(12)_2bb0a7ef.webp",
  "/manus-storage/1280x960(13)_911a3e25.webp",
  "/manus-storage/1280x960(14)_8e7a0bc0.webp",
  "/manus-storage/1280x960(16)_f8ddaaec.webp",
  "/manus-storage/1280x960(17)_d0e2f2dc.webp",
  "/manus-storage/1280x960(18)_b273e506.webp",
  "/manus-storage/1280x960(19)_ea55422b.webp",
  "/manus-storage/1280x960(20)_741562c2.webp",
  "/manus-storage/1280x960(21)_57d1d7be.webp",
  "/manus-storage/1280x960(23)_7188d14a.webp",
];

// Virtually staged photos — shown in separate section with disclaimer badge
export const virtuallyStaged = [
  "/manus-storage/1280x960_d40ce64d.webp",
  "/manus-storage/1280x960(1)_f4c7069c.webp",
  "/manus-storage/1280x960(2)_3f3c5fc4.webp",
  "/manus-storage/1280x960(3)_100b0179.webp",
  "/manus-storage/1280x960(4)_81826175.webp",
  "/manus-storage/1280x960(5)_1b1f144b.webp",
];

// FIFA Fan Zone images
export const fanzoneImages = [
  "/manus-storage/fifa_fanzone2_302ccc40.webp",
  "/manus-storage/Fanzone_136c1a9a.jpeg",
];

// Werks Building exterior
export const werksBuilding = "/manus-storage/Werks-Building_89f01b09.webp";

// Ticker tape items
export const tickerItems = [
  "4 Bedrooms",
  "3 Bathrooms",
  "1,900 sq ft",
  "Sleeps 8",
  "Whole Floor Penthouse",
  "Private Elevator Entry",
  "City and Mountain Views",
  "Large Terrace",
  "Fully Furnished",
  "Pet Friendly",
  "1 Block to SkyTrain",
  "12 Min Walk to BC Place",
  "FIFA World Cup 2026",
  "June 12 to July 7 Available",
  "Fairview, Vancouver",
];

// June & July 2026 booking calendar
// Blocked dates = already booked / unavailable
export const blockedDates: string[] = [
  // Pre-blocked for FIFA peak (owner can update)
];

export const fifaMatchDays = [
  "2026-06-12",
  "2026-06-18",
  "2026-06-24",
  "2026-07-02",
  "2026-07-07",
];
