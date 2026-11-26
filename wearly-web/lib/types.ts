export type ClothingCategory =
  'top' | 'bottom' | 'dress' | 'shoes' | 'jacket' | 'accessory';
export type Mood =
  | 'simple'
  | 'comfortable'
  | 'confident'
  | 'elegant'
  | 'bold'
  | 'relaxed'
  | 'classy'
  | 'trendy';
export type OccasionId =
  | 'work'
  | 'casual'
  | 'date'
  | 'party'
  | 'wedding'
  | 'travel'
  | 'dinner'
  | 'interview'
  | 'gym'
  | 'custom';
export type Gender = 'woman' | 'man' | 'nonbinary';

export type WardrobeItem = {
  id: string;
  name: string;
  imageUri: string;
  category: ClothingCategory;
  color: string;
  style: string;
  season: string;
  createdAt: string;
  imagePosition?: string;
  imageSize?: string;
  isDefault?: boolean;
  audience?: Gender[];
  availability?: 'clean' | 'wash' | 'packed' | 'unavailable';
  material?: string;
  fit?: 'regular' | 'slim' | 'relaxed' | 'oversized';
  warmth?: 1 | 2 | 3;
  price?: number;
  currency?: string;
  imageFingerprint?: string;
};

export type Outfit = {
  id: string;
  occasion: OccasionId;
  moods: Mood[];
  items: WardrobeItem[];
  explanation: string;
  createdAt: string;
  status: 'recommended' | 'worn';
  wornAt?: string;
  saved: boolean;
  customOccasion?: {
    name: string;
    details: string;
  };
};

export type Profile = {
  id: string;
  name: string;
  email: string;
  gender: Gender;
  avatarUrl?: string;
  styles: string[];
  moods: Mood[];
};

export type FeedbackReason =
  'love' | 'not-my-style' | 'too-formal' | 'too-warm';
export type StyleFeedback = {
  id: string;
  outfitId: string;
  itemIds: string[];
  occasion: OccasionId;
  reason: FeedbackReason;
  createdAt: string;
};
export type WearEvent = {
  id: string;
  outfitId: string;
  wornAt: string;
  outfit: Outfit;
};
export type OutfitPlan = {
  id: string;
  date: string;
  time: string;
  title: string;
  outfitId: string;
  occasion: OccasionId;
  notes: string;
  tripId?: string;
};
export type Trip = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  notes: string;
  packedItemIds: string[];
};
export type WeatherContext = {
  temperature: number;
  rain: boolean;
  location: string;
  fetchedAt: string;
  humidity?: number;
  indoors?: boolean;
};
export type LibraryState = {
  wardrobe: WardrobeItem[];
  outfits: Outfit[];
  feedback: StyleFeedback[];
  wearEvents: WearEvent[];
  plans: OutfitPlan[];
  trips: Trip[];
  settings: { reminders: boolean; reminderTime: string };
  seedVersion: number;
  sneakerCatalogVersion: number;
  sneakerColourVersion: number;
};
export type StylingOptions = {
  lockedItemIds?: string[];
  excludedItemIds?: string[];
  weather?: WeatherContext;
  rediscover?: boolean;
};
