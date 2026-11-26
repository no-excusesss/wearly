import { seedWardrobe } from './data';
import type { Gender, Outfit, WardrobeItem } from './types';

export const genderOptions: Array<{
  id: Gender;
  label: string;
  copy: string;
  image: string;
}> = [
  {
    id: 'woman',
    label: 'Woman',
    copy: 'Feminine style models',
    image: '/occasions/woman/work.png',
  },
  {
    id: 'man',
    label: 'Man',
    copy: 'Masculine style models',
    image: '/occasions/man/work.png',
  },
  {
    id: 'nonbinary',
    label: 'Non-binary',
    copy: 'A mixed editorial cast',
    image: '/occasions/neutral/custom.png',
  },
];
export const isGender = (value: unknown): value is Gender =>
  genderOptions.some((option) => option.id === value);
const defaults = new Map(seedWardrobe.map((item) => [item.id, item]));

export function itemMatchesGender(item: WardrobeItem, gender: Gender) {
  const catalogItem = defaults.get(item.id) ?? (item.isDefault
    ? seedWardrobe.find((sample) => {
        // Account merges namespace colliding IDs. Resolve the original sample
        // so older cached audience metadata cannot bypass corrected rules.
        const tail = item.id.slice(item.id.lastIndexOf('default-'));
        return tail === sample.id || (tail.startsWith(sample.id) && /^-\d+$/.test(tail.slice(sample.id.length)));
      })
    : undefined);
  // Personal uploads are never discarded or hidden because of gender.
  if (!item.isDefault && !catalogItem) return true;
  const audience = catalogItem?.audience ?? item.audience;
  return audience?.includes(gender) ?? gender === 'nonbinary';
}
export const outfitMatchesGender = (outfit: Outfit, gender: Gender) =>
  outfit.items.every((item) => itemMatchesGender(item, gender));
