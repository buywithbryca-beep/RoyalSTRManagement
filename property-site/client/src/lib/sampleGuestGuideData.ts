// Presentation-only data. Never import the production guide object here.
import type { CopperfieldGuestGuideData } from "./copperfieldGuestGuideData";

export const samplePropertyPhoto =
  "/manus-storage/public/sample-townhouse-exterior_49b476b9.png";
export const sampleAddress = "19826 45 St SE, Calgary";
export const sampleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(sampleAddress + ", AB")}`;

export const sampleGuestGuide: CopperfieldGuestGuideData = {
  checkIn: {
    arrivalTime: "4:00 PM · sample",
    address: sampleAddress,
    mapsUrl: sampleMapsUrl,
    steps: [
      "Open Google Maps directions to 19826 45 St SE, Calgary. The supplied exterior photo is shown below for this presentation.",
      "For a live guest guide, your host would send confirmed entry instructions and your personal access code separately.",
      "This is a presentation sample. Entry instructions and check-in time must be confirmed before use for a real stay.",
    ],
    lock: {
      codeNote:
        "Sample: your personal access code would be provided separately in your reservation message.",
      lockNote:
        "The lock model and operating instructions for this property have not been supplied. Confirm these with your host.",
    },
  },
  wifi: { network: "Townhouse_Guest_Demo", password: "SampleOnly2027" },
  parking: {
    title: "Parking details · sample",
    detail:
      "Your host would add the assigned stall, permitted street zones, and parking photos here. No parking arrangement has been confirmed for this presentation property. Always follow posted signs.",
  },
  checkOut: {
    time: "11:00 AM · sample",
    steps: [
      "Sample: check the home for your personal belongings.",
      "Sample: turn off lights and close windows before leaving.",
      "Your host would add the confirmed waste, key, and door-lock instructions here before a real stay.",
    ],
  },
  houseRules: [
    "Sample house rules only — confirm the final rules with your host.",
    "Respect neighbours and keep noise low, especially overnight.",
    "Please remove outdoor shoes inside the home.",
    "Smoking, pet, and visitor policies would be confirmed before a live stay.",
  ],
  help: {
    urgent:
      "For a real emergency in Canada, call 911. This presentation sample does not connect to a monitored support service.",
    support:
      "A live guide would direct guests to their host through the booking platform. No guest message is sent from this sample.",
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
    houseFront: samplePropertyPhoto,
    frontDoor: "",
    yaleLock: "",
    yaleLockOpenClose: "",
    parkingMap: "",
    streetParking: "",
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
      image:
        "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/mega-courts-20261103.jpg",
    },
    {
      name: "Golf Fanatics",
      category: "Heated driving range",
      blurb:
        "Heated upper and lower deck stalls with snacks for a relaxed golf outing.",
      website: "https://golffanatics.ca/",
      image:
        "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/golf-fanatics-20261103.jpg",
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
      blurb:
        "The Calgary Highfield location for bowling, food, and casual group time.",
      website: "https://www.splitsvillebowl.ca/calgary-highfield",
      image:
        "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/splitsville-highfield-20261103.webp",
    },
  ],
  explore: [
    {
      name: "Fish Creek Park",
      category: "Walk, bike, and reset",
      blurb:
        "A favourite Calgary green space for riverside paths, easy walks, and a relaxed afternoon outdoors.",
      website: "https://www.alberta.ca/fish-creek-provincial-park",
      image:
        "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/fish-creek-park-20261103.jpg",
      secondaryImage:
        "https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/fish-creek-event-map-20261103.webp",
      secondaryImageCaption:
        "Fish Creek event map from June 7, 2025. Supplied for orientation, not a current event schedule.",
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
