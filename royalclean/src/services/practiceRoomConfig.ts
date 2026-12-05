export interface PracticeRoomConfig {
  id: string;
  name: string;
  instructions: string;
  checklist: readonly { id: string; label: string }[];
  references: readonly { src: string; alt: string; caption: string }[];
}

// User supplied sample references, not an approved property cleaning specification.
// Stable job, room and checklist IDs intentionally preserve existing device drafts.
const willowRooms: readonly PracticeRoomConfig[] = [
  {
    id: 'entry',
    name: 'Entry',
    instructions: 'Practice a welcoming entry reset for the Seton Social sample.',
    checklist: [
      { id: 'entry-mat', label: 'Shake out the entry mat and remove loose dirt' },
      { id: 'entry-surfaces', label: 'Wipe the entry shelf and door handles' },
      { id: 'entry-floor', label: 'Vacuum and mop the entry floor' },
    ],
    references: [
      {
        src: '/clean/assets/seton-social/exterior.webp',
        alt: 'User supplied sample townhouse exterior with front steps and white railings',
        caption: 'Seton Social exterior sample. Virtually staged, not actual cleaning evidence or an entry checklist requirement.',
      },
    ],
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    instructions: 'Practice resetting the Seton Social kitchen for the next sample stay.',
    checklist: [
      { id: 'kitchen-counters', label: 'Clean the counters and backsplash' },
      { id: 'kitchen-sink', label: 'Wash the sink and polish the tap' },
      { id: 'kitchen-appliances', label: 'Wipe the microwave interior and appliance fronts' },
    ],
    references: [
      {
        src: '/clean/assets/seton-social/kitchen.webp',
        alt: 'Seton Social sample kitchen with a white island and green accents',
        caption: 'User supplied kitchen sample, not actual cleaning evidence or a verified finished result.',
      },
      {
        src: '/clean/assets/seton-social/refrigerator.webp',
        alt: 'User supplied sample of an open refrigerator with empty shelves',
        caption: 'User supplied refrigerator sample, not actual cleaning evidence or a new checklist requirement.',
      },
      {
        src: '/clean/assets/seton-social/welcome-tray.webp',
        alt: 'User supplied welcome tray sample on the kitchen island',
        caption: 'User supplied welcome tray sample. Contents are illustrative, not required inventory. Not actual cleaning evidence.',
      },
    ],
  },
  {
    id: 'living-room',
    name: 'Living Room',
    instructions: 'Practice a tidy Seton Social lounge reset. The supplied image is a virtually staged sample.',
    checklist: [
      { id: 'living-room-sofas', label: 'Vacuum the sofas and arrange the cushions' },
      { id: 'living-room-surfaces', label: 'Dust the coffee table and reachable surfaces' },
      { id: 'living-room-floor', label: 'Vacuum the lounge floor and rug' },
    ],
    references: [
      {
        src: '/clean/assets/seton-social/living-room.webp',
        alt: 'Virtually staged sample living room with a neutral sofa and green cushions',
        caption: 'User supplied living room sample. Virtually staged, not actual cleaning evidence or a required finished result.',
      },
    ],
  },
  {
    id: 'primary-bedroom',
    name: 'Primary Bedroom',
    instructions: 'Practice preparing the Seton Social primary sleeping space for a sample guest.',
    checklist: [
      { id: 'primary-bedroom-linen', label: 'Replace used linen and make the primary bed' },
      { id: 'primary-bedroom-surfaces', label: 'Dust the bedside tables and dresser' },
      { id: 'primary-bedroom-floor', label: 'Vacuum around and beneath accessible bed edges' },
    ],
    references: [
      {
        src: '/clean/assets/seton-social/primary-bedroom.webp',
        alt: 'Virtually staged primary bedroom sample with green bedding and matching bedside lamps',
        caption: 'User supplied primary bedroom sample. Virtually staged, not actual cleaning evidence or a required finished result.',
      },
    ],
  },
  {
    id: 'bedroom-2',
    name: 'Bedroom 2',
    instructions: 'Practice a fresh linen and surface reset in the second Seton Social bedroom.',
    checklist: [
      { id: 'bedroom-2-linen', label: 'Replace used linen and neatly arrange the bedding' },
      { id: 'bedroom-2-surfaces', label: 'Dust the bedside surfaces and vacuum the floor' },
    ],
    references: [
      {
        src: '/clean/assets/seton-social/bedroom-2.webp',
        alt: 'User supplied second bedroom sample with white bedding and folded towels',
        caption: 'User supplied second bedroom sample, not actual cleaning evidence or a verified finished result.',
      },
    ],
  },
  {
    id: 'bathroom',
    name: 'Bathroom',
    instructions: 'Practice a clean bathroom reset for the Seton Social sample stay.',
    checklist: [
      { id: 'bathroom-wash', label: 'Clean the basin, shower and toilet with suitable products' },
      { id: 'bathroom-mirror', label: 'Polish the mirror and wipe the tap' },
      { id: 'bathroom-finish', label: 'Set out clean towels and mop the floor' },
    ],
    references: [
      {
        src: '/clean/assets/seton-social/bathroom.webp',
        alt: 'User supplied bathroom sample with a white vanity, tub and shower curtain',
        caption: 'User supplied bathroom sample, not actual cleaning evidence or a verified finished result.',
      },
    ],
  },
  {
    id: 'laundry',
    name: 'Laundry',
    instructions: 'Practice leaving the Seton Social laundry area clean and orderly.',
    checklist: [
      { id: 'laundry-linen', label: 'Gather used linen and place clean linen neatly on the shelf' },
      { id: 'laundry-surfaces', label: 'Wipe appliance fronts and clean the laundry floor' },
    ],
    references: [
      {
        src: '/clean/assets/seton-social/linencloset.jpeg',
        alt: 'User supplied setup reference showing folded linens and woven baskets on shelves',
        caption: 'User supplied linen storage setup reference, not actual cleaning evidence or a required stock count.',
      },
      {
        src: '/clean/assets/seton-social/laundry.jpeg',
        alt: 'User supplied setup reference showing a washer, dryer, folded towels and a clear counter',
        caption: 'User supplied appliance and counter setup reference, not actual cleaning evidence or an additional checklist requirement.',
      },
    ],
  },
  {
    id: 'balcony',
    name: 'Balcony',
    instructions: 'Practice a simple outdoor tidy for the Seton Social sample balcony.',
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
