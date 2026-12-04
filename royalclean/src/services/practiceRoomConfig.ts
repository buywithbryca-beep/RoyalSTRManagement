export interface PracticeRoomConfig {
  id: string;
  name: string;
  instructions: string;
  checklist: readonly { id: string; label: string }[];
  references: readonly { src: string; alt: string; caption: string }[];
}

// Illustrative local practice fixtures, not an approved property cleaning specification.
const willowRooms: readonly PracticeRoomConfig[] = [
  {
    id: 'entry',
    name: 'Entry',
    instructions: 'Practice a welcoming entry reset for the fictional Willow Loft.',
    checklist: [
      { id: 'entry-mat', label: 'Shake out the entry mat and remove loose dirt' },
      { id: 'entry-surfaces', label: 'Wipe the entry shelf and door handles' },
      { id: 'entry-floor', label: 'Vacuum and mop the entry floor' },
    ],
    references: [],
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    instructions: 'Practice resetting the Willow Loft kitchen for the next fictional stay.',
    checklist: [
      { id: 'kitchen-counters', label: 'Clean the counters and backsplash' },
      { id: 'kitchen-sink', label: 'Wash the sink and polish the tap' },
      { id: 'kitchen-appliances', label: 'Wipe the microwave interior and appliance fronts' },
    ],
    references: [],
  },
  {
    id: 'living-room',
    name: 'Living Room',
    instructions: 'Practice a tidy Willow Loft lounge reset. The stock image is illustrative only.',
    checklist: [
      { id: 'living-room-sofas', label: 'Vacuum the sofas and arrange the cushions' },
      { id: 'living-room-surfaces', label: 'Dust the coffee table and reachable surfaces' },
      { id: 'living-room-floor', label: 'Vacuum the lounge floor and rug' },
    ],
    references: [
      {
        src: '/clean/assets/willow-loft.webp',
        alt: 'Illustrative stock living room with white sofas and garden windows',
        caption: 'Stock reference for practice only. Not a verified photo of the Willow Loft or a required finished result.',
      },
    ],
  },
  {
    id: 'primary-bedroom',
    name: 'Primary Bedroom',
    instructions: 'Practice preparing the Willow Loft primary sleeping space for a fictional guest.',
    checklist: [
      { id: 'primary-bedroom-linen', label: 'Replace used linen and make the primary bed' },
      { id: 'primary-bedroom-surfaces', label: 'Dust the bedside tables and dresser' },
      { id: 'primary-bedroom-floor', label: 'Vacuum around and beneath accessible bed edges' },
    ],
    references: [],
  },
  {
    id: 'bedroom-2',
    name: 'Bedroom 2',
    instructions: 'Practice a fresh linen and surface reset in the second Willow Loft bedroom.',
    checklist: [
      { id: 'bedroom-2-linen', label: 'Replace used linen and neatly arrange the bedding' },
      { id: 'bedroom-2-surfaces', label: 'Dust the bedside surfaces and vacuum the floor' },
    ],
    references: [],
  },
  {
    id: 'bathroom',
    name: 'Bathroom',
    instructions: 'Practice a clean bathroom reset for the fictional Willow Loft stay.',
    checklist: [
      { id: 'bathroom-wash', label: 'Clean the basin, shower and toilet with suitable products' },
      { id: 'bathroom-mirror', label: 'Polish the mirror and wipe the tap' },
      { id: 'bathroom-finish', label: 'Set out clean towels and mop the floor' },
    ],
    references: [],
  },
  {
    id: 'laundry',
    name: 'Laundry',
    instructions: 'Practice leaving the Willow Loft laundry area clean and orderly.',
    checklist: [
      { id: 'laundry-linen', label: 'Gather used linen and place clean linen neatly on the shelf' },
      { id: 'laundry-surfaces', label: 'Wipe appliance fronts and clean the laundry floor' },
    ],
    references: [],
  },
  {
    id: 'balcony',
    name: 'Balcony',
    instructions: 'Practice a simple outdoor tidy for the fictional Willow Loft balcony.',
    checklist: [
      { id: 'balcony-surfaces', label: 'Wipe the outdoor table and chairs' },
      { id: 'balcony-floor', label: 'Sweep loose dirt and leaves from the balcony floor' },
    ],
    references: [],
  },
];

export function getPracticeRooms(jobId: string): PracticeRoomConfig[] {
  if (jobId !== 'practice-willow') return [];
  return willowRooms.map((room) => ({
    ...room,
    checklist: room.checklist.map((item) => ({ ...item })),
    references: room.references.map((reference) => ({ ...reference })),
  }));
}
