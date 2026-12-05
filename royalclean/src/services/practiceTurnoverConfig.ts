export interface PracticeInventoryConfig {
  id: string;
  name: string;
  expectedQuantity: number;
  unit: string;
}

export interface PracticeDepartureCheck {
  id: string;
  label: string;
}

export interface PracticeTurnoverConfig {
  jobId: 'practice-willow';
  propertyName: 'Seton Social';
  inventory: PracticeInventoryConfig[];
  departureChecks: PracticeDepartureCheck[];
}

// Illustrative property specific practice fixtures, not an approved RoyalSTR contract.
const willow: PracticeTurnoverConfig = {
  jobId: 'practice-willow',
  propertyName: 'Seton Social',
  inventory: [
    { id: 'coffee-pods', name: 'Coffee pods', expectedQuantity: 24, unit: 'pods' },
    { id: 'toilet-paper', name: 'Toilet paper', expectedQuantity: 8, unit: 'rolls' },
    { id: 'paper-towels', name: 'Paper towels', expectedQuantity: 2, unit: 'rolls' },
    { id: 'dishwasher-tablets', name: 'Dishwasher tablets', expectedQuantity: 12, unit: 'tablets' },
    { id: 'laundry-detergent', name: 'Laundry detergent', expectedQuantity: 1, unit: 'bottles' },
    { id: 'toiletries', name: 'Toiletries', expectedQuantity: 4, unit: 'sets' },
    { id: 'garbage-bags', name: 'Garbage bags', expectedQuantity: 10, unit: 'bags' },
  ],
  departureChecks: [
    { id: 'keys-returned', label: 'Return the Seton Social keys to their designated place' },
    { id: 'supplies-checked', label: 'Check the configured supplies and record any shortage' },
    { id: 'lost-found-checked', label: 'Check for lost property and report anything found' },
    { id: 'doors-secured', label: 'Secure the entry and balcony doors before leaving' },
  ],
};

export const PRACTICE_ISSUE_CATEGORIES = [
  { id: 'broken_item', label: 'Broken item' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'damage', label: 'Damage' },
  { id: 'missing_item', label: 'Missing item' },
  { id: 'low_supplies', label: 'Low supplies' },
  { id: 'lost_and_found', label: 'Lost and found' },
  { id: 'other', label: 'Other' },
] as const;

export const PRACTICE_URGENT_SAFETY_NOTICE =
  'Follow the property safety instructions and contact the responsible person yourself if needed. Practice mode does not notify a manager or assign blame.';

export function getPracticeTurnoverConfig(jobId: string): PracticeTurnoverConfig | null {
  if (jobId !== willow.jobId) return null;
  return {
    ...willow,
    inventory: willow.inventory.map((item) => ({ ...item })),
    departureChecks: willow.departureChecks.map((check) => ({ ...check })),
  };
}
