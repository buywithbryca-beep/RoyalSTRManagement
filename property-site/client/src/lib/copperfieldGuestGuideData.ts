export type CopperfieldFavourite = {
  name: string;
  category: string;
  blurb: string;
  website: string;
  image: string;
  secondaryImage?: string;
  secondaryImageCaption?: string;
};

export type CopperfieldShoppingPlace = {
  name: string;
  address: string;
  mapsUrl: string;
  image: string;
};

export type CopperfieldGuestGuideData = {
  checkIn: {
    arrivalTime: string;
    address: string;
    mapsUrl: string;
    steps: string[];
    lock: { codeNote: string; lockNote: string };
  };
  wifi: { network: string; password: string };
  parking: { title: string; detail: string };
  checkOut: { time: string; steps: string[] };
  houseRules: string[];
  help: { urgent: string; support: string };
  shopping: CopperfieldShoppingPlace[];
  visuals: {
    houseFront: string;
    frontDoor: string;
    yaleLock: string;
    yaleLockOpenClose: string;
    parkingMap: string;
    streetParking: string;
  };
  favourites: CopperfieldFavourite[];
  explore: CopperfieldFavourite[];
};

// This is intentionally an unlisted public guest guide. Anyone with the route
// can read this data. Keep `noindex, nofollow, noarchive` on the route but do
// not treat it as access protection. Operational access codes remain outside
// this source and are shared with confirmed guests separately.
export const copperfieldGuestGuide: CopperfieldGuestGuideData = {
  checkIn: {
    arrivalTime: "4:00 PM",
    address: "Unit 216 Copperleaf Way SE, Calgary",
    mapsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=216+Copperleaf+Way+SE%2C+Calgary%2C+AB",
    steps: [
      "Open directions in Google Maps and look for the highlighted Unit 216 entrance shown below.",
      "Use the Unit 216 front door. Your Yale smart lock code is sent separately in your reservation messages and becomes active shortly before check in.",
      "To lock when leaving, close the door fully and press the round Yale button. Please do not share your access code.",
    ],
    lock: {
      codeNote:
        "Your Yale access code is provided separately in your reservation message and becomes active shortly before check in.",
      lockNote:
        "To lock when leaving, close the door fully and press the round Yale button.",
    },
  },
  wifi: {
    network: "DEPLOY_REPLACE_WITH_COPPERFIELD_WIFI_SSID",
    password: "DEPLOY_REPLACE_WITH_COPPERFIELD_WIFI_PASSWORD",
  },
  parking: {
    title: "Street parking nearby",
    detail:
      "Please use the highlighted available street parking zones shown on the map. Review the street level image before parking and always follow posted City of Calgary restrictions.",
  },
  checkOut: {
    time: "11:00 AM",
    steps: [
      "Please place garbage in the black bin and recycling in the blue bin. Both are in front of the home near the entry.",
      "Do a quick sweep for personal belongings, turn off lights, and close all windows.",
      "Close the front door fully and press the round Yale button to lock it.",
    ],
  },
  houseRules: [
    "No pets, smoking, or parties.",
    "Quiet hours are 10:00 PM to 9:00 AM.",
    "Please remove outside shoes inside the home.",
    "Turn off lights and close all windows when leaving.",
    "We use regular household cleaning products in moderation and do not use plug in air fresheners. Guests with strong scent sensitivities may want to keep this in mind.",
  ],
  help: {
    urgent:
      "For an emergency, call 911. For an urgent stay issue, reply in your reservation message with a short description and photo if helpful.",
    support:
      "For non urgent questions, send a message through your booking platform and the host team will reply as soon as possible.",
  },
  shopping: [
    {
      name: "Walmart Supercentre",
      address: "4705 130 Ave SE, Calgary, AB T2Z 4J2",
      mapsUrl:
        "https://www.google.com/maps/search/?api=1&query=Walmart+Supercentre+4705+130+Ave+SE+Calgary+AB+T2Z+4J2",
      image: "/manus-storage/copperfield-shopping-walmart_dd81a3bf.webp",
    },
    {
      name: "Real Canadian Superstore",
      address: "4700 130 Ave SE #100, Calgary, AB T2Z 4E7",
      mapsUrl:
        "https://www.google.com/maps/search/?api=1&query=Real+Canadian+Superstore+4700+130+Ave+SE+100+Calgary+AB+T2Z+4E7",
      image: "/manus-storage/copperfield-shopping-superstore_f1e7e24a.jpg",
    },
    {
      name: "Safeway",
      address: "4915 130 Ave SE #100, Calgary, AB T2Z 3V8",
      mapsUrl:
        "https://www.google.com/maps/search/?api=1&query=Safeway+4915+130+Ave+SE+100+Calgary+AB+T2Z+3V8",
      image: "/manus-storage/copperfield-shopping-safeway_d0642bef.jpeg",
    },
    {
      name: "M&M Food Market",
      address: "4307 130 Ave SE, Calgary, AB T2Z 3V8",
      mapsUrl:
        "https://www.google.com/maps/search/?api=1&query=M%26M+Food+Market+4307+130+Ave+SE+Calgary+AB+T2Z+3V8",
      image: "/manus-storage/copperfield-shopping-m-and-m_e477669c.avif",
    },
    {
      name: "Lina's Italian Supermercato",
      address: "130th Avenue SE, Calgary",
      mapsUrl:
        "https://www.google.com/maps/search/?api=1&query=Lina%27s+Italian+Supermercato+130th+Avenue+SE+Calgary",
      image: "/manus-storage/copperfield-shopping-linas_f88fd085.webp",
    },
  ],
  visuals: {
    houseFront: "/manus-storage/copperfield-guest-house-front_df8fe84d.png",
    frontDoor: "/manus-storage/copperfield-guest-front-door_a1e457ba.webp",
    yaleLock: "/manus-storage/copperfield-guest-yale-lock_50a1c298.png",
    yaleLockOpenClose:
      "/manus-storage/yale-smart-lock-open-close_73c95bfa.png",
    parkingMap: "/manus-storage/copperfield-guest-parking-map_c954123d.png",
    streetParking:
      "/manus-storage/copperfield-guest-street-parking_a69aca93.png",
  },
  favourites: [
    {
      name: "LaunchPad Golf",
      category: "Food, drinks and driving range",
      blurb:
        "An entertaining driving range in Heritage Pointe with food, drinks, and a lively group friendly atmosphere.",
      website: "https://www.launchpadgolf.com/",
      image: "/manus-storage/copperfield-favourite-launchpad_9d18d8ca.jpeg",
    },
    {
      name: "Chairman’s Steakhouse",
      category: "A polished dinner out",
      blurb:
        "A special occasion steakhouse choice when you are looking for a memorable evening nearby.",
      website: "",
      image: "/manus-storage/copperfield-favourite-chairmans_33931885.jpeg",
    },
    {
      name: "Mega Courts",
      category: "Indoor pickleball",
      blurb:
        "A dedicated indoor pickleball option for active groups and an easy way to fit in a game.",
      website: "https://www.megacourts.ca/",
      image: "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/mega-courts-20261103.jpg",
    },
    {
      name: "Golf Fanatics",
      category: "Heated driving range",
      blurb:
        "Heated upper and lower deck stalls with snacks for a relaxed golf outing.",
      website: "https://golffanatics.ca/",
      image: "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/golf-fanatics-20261103.jpg",
    },
    {
      name: "Speeders Calgary Chinook",
      category: "Eat, play and race",
      blurb:
        "An indoor karting option for groups looking for something different.",
      website: "https://speeders.ca/",
      image:
        "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/speeders-chinook-20261103.jpeg",
    },
    {
      name: "Splitsville Bowl Calgary Highfield",
      category: "Bowling and games",
      blurb: "The Calgary Highfield location for bowling, food, and casual group time.",
      website: "https://www.splitsvillebowl.ca/calgary-highfield",
      image: "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/splitsville-highfield-20261103.webp",
    },
  ],
  explore: [
    {
      name: "Fish Creek Park",
      category: "Walk, bike, and reset",
      blurb:
        "A favourite Calgary green space for riverside paths, easy walks, and a relaxed afternoon outdoors.",
      website: "https://www.alberta.ca/fish-creek-provincial-park",
      image: "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/fish-creek-park-20261103.jpg",
      secondaryImage: "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/fish-creek-event-map-20261103.webp",
      secondaryImageCaption: "Fish Creek event map from June 7, 2025. Supplied for orientation, not a current event schedule.",
    },
    {
      name: "Seton YMCA",
      category: "Fitness and family time",
      blurb:
        "A full facility option nearby when the day calls for a swim, workout, or indoor activity.",
      website: "https://www.ymcacalgary.org/locations/seton",
      image:
        "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/seton-ymca-20261103.webp",
    },
  ],
};
