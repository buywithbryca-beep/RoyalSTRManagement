export interface PracticeJob {
  id: string;
  assignedCleanerId: string;
  name: string;
  address: string;
  image: string;
  imageAlt: string;
  bedrooms: number;
  bathrooms: number;
  scheduled: string;
  checkout: string;
  checkin: string | null;
  day: string;
  assignment: "Confirmed" | "Awaiting confirmation";
}

const jobs: readonly PracticeJob[] = Object.freeze([
  {
    assignedCleanerId: "practice-maya",
    id: "practice-willow",
    name: "Seton Social",
    address: "12345 45 St SE, Calgary",
    image: "/clean/assets/seton-social/kitchen.webp",
    imageAlt:
      "User supplied Seton Social sample kitchen with a white island, green accents and two stools",
    bedrooms: 2,
    bathrooms: 2,
    scheduled: "11:00 AM",
    checkout: "10:00 AM",
    checkin: "4:00 PM",
    day: "Today",
    assignment: "Confirmed",
  },
  {
    assignedCleanerId: "practice-maya",
    id: "practice-cedar",
    name: "Cedar House",
    address: "28 Cedar Way, Calgary",
    image: "/clean/assets/cedar-house.webp",
    imageAlt:
      "Illustrative airy living room with a fireplace and garden windows",
    bedrooms: 3,
    bathrooms: 2,
    scheduled: "11:30 AM",
    checkout: "11:00 AM",
    checkin: "4:00 PM",
    day: "Tomorrow",
    assignment: "Confirmed",
  },
  {
    assignedCleanerId: "practice-maya",
    id: "practice-parkview",
    name: "The Parkview Suite",
    address: "306 Parkview Place, Calgary",
    image: "/clean/assets/parkview-suite.webp",
    imageAlt: "Illustrative apartment living room with windows facing the city",
    bedrooms: 1,
    bathrooms: 1,
    scheduled: "10:00 AM",
    checkout: "9:30 AM",
    checkin: null,
    day: "Monday",
    assignment: "Awaiting confirmation",
  },
]);

/** C1 read-only fixture boundary. Intentionally has no network or mutation methods.
 * Replace only after the actual RoyalSTR backend contract is approved.
 */
export const practiceService = Object.freeze({
  mode: "practice" as const,
  cleaner: Object.freeze({
    firstName: "Maya",
    fullName: "Maya Bennett",
    initials: "MB",
  }),
  getTodayJob: (): PracticeJob => ({ ...jobs.filter(job => job.assignedCleanerId === "practice-maya")[0] }),
  getUpcomingJobs: (): PracticeJob[] =>
    jobs.filter(job => job.assignedCleanerId === "practice-maya").slice(1).map((job) => ({ ...job })),
  getAllJobs: (): PracticeJob[] => jobs.filter(job => job.assignedCleanerId === "practice-maya").map((job) => ({ ...job })),
  getJob: (id: string): PracticeJob | undefined => {
    const job = jobs.find((record) => record.id === id && record.assignedCleanerId === "practice-maya");
    return job ? { ...job } : undefined;
  },
});
