export type ClothingCategory = 'top' | 'bottom' | 'dress' | 'shoes' | 'jacket' | 'accessory';
export type Mood = 'simple' | 'comfortable' | 'confident' | 'elegant' | 'bold' | 'relaxed' | 'classy' | 'trendy';
export type Occasion = 'work' | 'casual' | 'date' | 'party' | 'wedding' | 'travel' | 'dinner' | 'interview' | 'gym' | 'custom';
export type Gender = 'woman' | 'man' | 'nonbinary';

export type UserRow = {
  id: string;
  name: string;
  email: string;
  gender: Gender;
  avatar_url: string | null;
  provider: 'email' | 'google';
  password_hash: string | null;
  google_sub: string | null;
  style_preferences: string[];
  mood_preferences: string[];
  onboarding_complete: boolean;
  created_at: string;
};

export type ApiUser = {
  id: string;
  name: string;
  email: string;
  gender: Gender;
  avatarUrl?: string;
  provider: 'email' | 'google';
  stylePreferences: string[];
  moodPreferences: string[];
  onboardingComplete: boolean;
  createdAt: string;
};

export type WardrobeItemRow = {
  id: string;
  user_id: string;
  name: string;
  image_uri: string;
  category: ClothingCategory;
  color: string;
  style: string | null;
  season: string | null;
  created_at: string;
};

export type OutfitRow = {
  id: string;
  user_id: string;
  occasion: Occasion;
  moods: Mood[];
  items: WardrobeItemRow[];
  signature: string | null;
  explanation: string | null;
  status: 'recommended' | 'worn';
  saved: boolean;
  created_at: string;
};
