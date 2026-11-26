import type { ClothingCategory, Gender, Mood, OccasionId, WardrobeItem } from './types';
import { sneakerWardrobe } from './sneaker-catalog';

const characterImages = (occasion: OccasionId) => ({
  woman: `/occasions/woman/${occasion}.png`,
  man: `/occasions/man/${occasion}.png`,
  nonbinary: `/occasions/neutral/${occasion}.png`,
}) satisfies Record<Gender, string>;

export const occasions: Array<{ id: OccasionId; label: string; tone: string; description: string; images: Record<Gender, string> }> = [
  { id: 'work', label: 'Work', tone: 'Structured layers', description: 'Polished pieces with quiet authority.', images: characterImages('work') },
  { id: 'casual', label: 'Casual', tone: 'Easy polish', description: 'Relaxed combinations that still feel intentional.', images: characterImages('casual') },
  { id: 'date', label: 'Date', tone: 'Soft confidence', description: 'A considered look with a little attraction.', images: characterImages('date') },
  { id: 'party', label: 'Party', tone: 'Statement energy', description: 'Expressive pieces made for the spotlight.', images: characterImages('party') },
  { id: 'wedding', label: 'Wedding', tone: 'Refined occasionwear', description: 'Elegant dressing for a memorable celebration.', images: characterImages('wedding') },
  { id: 'travel', label: 'Travel', tone: 'Comfort in motion', description: 'Practical layers that move beautifully.', images: characterImages('travel') },
  { id: 'dinner', label: 'Dinner', tone: 'Evening ease', description: 'Elevated style with an effortless finish.', images: characterImages('dinner') },
  { id: 'interview', label: 'Interview', tone: 'Quiet authority', description: 'Sharp, composed pieces for a strong first impression.', images: characterImages('interview') },
  { id: 'gym', label: 'Gym', tone: 'Clean movement', description: 'Performance-ready pieces with easy comfort.', images: characterImages('gym') },
  { id: 'custom', label: 'Custom', tone: 'Your own brief', description: 'Set the tone and make the occasion yours.', images: characterImages('custom') },
];

export const moods: Array<{ id: Mood; label: string }> = [
  { id: 'simple', label: 'Simple' },
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'confident', label: 'Confident' },
  { id: 'elegant', label: 'Elegant' },
  { id: 'bold', label: 'Bold' },
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'classy', label: 'Classy' },
  { id: 'trendy', label: 'Trendy' },
];

export const categories: Array<{ id: ClothingCategory; label: string }> = [
  { id: 'top', label: 'Tops' },
  { id: 'bottom', label: 'Bottoms' },
  { id: 'dress', label: 'Dresses' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'jacket', label: 'Jackets' },
  { id: 'accessory', label: 'Accessories' },
];

const cropPositions = ['0% 0%', '50% 0%', '100% 0%', '0% 50%', '50% 50%', '100% 50%', '0% 100%', '50% 100%', '100% 100%'];

function defaultItem(
  id: string,
  name: string,
  category: ClothingCategory,
  color: string,
  style: string,
  season: string,
  index: number,
  audience: Gender[],
): WardrobeItem {
  const catalogs: Record<ClothingCategory, string> = {
    top: 'tops',
    bottom: 'bottoms',
    dress: 'dresses',
    shoes: 'shoes',
    jacket: 'jackets',
    accessory: 'accessories',
  };
  const catalog = catalogs[category];
  return {
    id: `default-${id}`,
    name,
    imageUri: `/wardrobe/${catalog}-catalog.png`,
    category,
    color,
    style,
    season,
    imagePosition: cropPositions[index],
    imageSize: '300% 300%',
    isDefault: true,
    audience,
    createdAt: `2026-09-${String(28 - index).padStart(2, '0')}T09:00:00.000Z`,
  };
}

export const seedWardrobe: WardrobeItem[] = [
  // Tops: three round-necks and four polos, as requested.
  defaultItem('top-black-round-neck', 'Black round-neck T-shirt', 'top', 'Black', 'Essential', 'All season', 0, ['man', 'nonbinary']),
  defaultItem('top-white-round-neck', 'White round-neck T-shirt', 'top', 'White', 'Essential', 'All season', 1, ['man', 'nonbinary']),
  defaultItem('top-olive-round-neck', 'Olive round-neck T-shirt', 'top', 'Olive', 'Casual', 'All season', 2, ['man', 'nonbinary']),
  defaultItem('top-navy-polo', 'Navy polo shirt', 'top', 'Navy', 'Smart casual', 'All season', 3, ['man', 'nonbinary']),
  defaultItem('top-burgundy-polo', 'Burgundy polo shirt', 'top', 'Burgundy', 'Smart casual', 'All season', 4, ['man', 'nonbinary']),
  defaultItem('top-cream-polo', 'Cream polo shirt', 'top', 'Cream', 'Quiet luxury', 'Spring / Summer', 5, ['man', 'nonbinary']),
  defaultItem('top-blue-polo', 'Sky-blue polo shirt', 'top', 'Sky blue', 'Smart casual', 'Spring / Summer', 6, ['man', 'nonbinary']),

  defaultItem('bottom-black-trousers', 'Black tailored trousers', 'bottom', 'Black', 'Smart', 'All season', 0, ['man', 'nonbinary']),
  defaultItem('bottom-navy-chinos', 'Navy chinos', 'bottom', 'Navy', 'Smart casual', 'All season', 1, ['man', 'nonbinary']),
  defaultItem('bottom-blue-jeans', 'Blue straight-leg jeans', 'bottom', 'Blue', 'Casual', 'All season', 2, ['man', 'nonbinary']),
  defaultItem('bottom-cream-linen', 'Cream linen trousers', 'bottom', 'Cream', 'Relaxed', 'Spring / Summer', 3, ['man', 'nonbinary']),
  defaultItem('bottom-grey-joggers', 'Grey joggers', 'bottom', 'Grey', 'Sporty', 'All season', 4, ['man', 'nonbinary']),
  defaultItem('bottom-olive-cargos', 'Olive cargo trousers', 'bottom', 'Olive', 'Streetwear', 'All season', 5, ['man', 'nonbinary']),
  defaultItem('bottom-dark-jeans', 'Dark indigo jeans', 'bottom', 'Indigo', 'Classic', 'All season', 6, ['man', 'nonbinary']),
  defaultItem('bottom-tan-shorts', 'Tan tailored shorts', 'bottom', 'Tan', 'Casual', 'Summer', 7, ['man', 'nonbinary']),
  defaultItem('bottom-charcoal-pleated', 'Charcoal pleated trousers', 'bottom', 'Charcoal', 'Elegant', 'All season', 8, ['man', 'nonbinary']),

  defaultItem('dress-black-midi', 'Black midi dress', 'dress', 'Black', 'Classic', 'All season', 0, ['woman', 'nonbinary']),
  defaultItem('dress-emerald-wrap', 'Emerald wrap dress', 'dress', 'Emerald', 'Elegant', 'All season', 1, ['woman', 'nonbinary']),
  defaultItem('dress-floral-day', 'Floral day dress', 'dress', 'Floral', 'Romantic', 'Spring / Summer', 2, ['woman', 'nonbinary']),
  defaultItem('dress-champagne-slip', 'Champagne satin slip dress', 'dress', 'Champagne', 'Evening', 'All season', 3, ['woman', 'nonbinary']),
  defaultItem('dress-navy-shirt', 'Navy shirt dress', 'dress', 'Navy', 'Smart', 'All season', 4, ['woman', 'nonbinary']),
  defaultItem('dress-red-cocktail', 'Red cocktail dress', 'dress', 'Red', 'Bold', 'All season', 5, ['woman', 'nonbinary']),
  defaultItem('dress-cream-knit', 'Cream knit dress', 'dress', 'Cream', 'Minimal', 'Autumn / Winter', 6, ['woman', 'nonbinary']),
  defaultItem('dress-printed-maxi', 'Printed maxi dress', 'dress', 'Multicolor', 'Bohemian', 'Spring / Summer', 7, ['woman', 'nonbinary']),
  defaultItem('dress-blue-tailored', 'Powder-blue tailored dress', 'dress', 'Powder blue', 'Polished', 'Spring / Summer', 8, ['woman', 'nonbinary']),

  defaultItem('shoes-white-sneakers', 'White leather sneakers', 'shoes', 'White', 'Minimal', 'All season', 0, ['woman', 'man', 'nonbinary']),
  defaultItem('shoes-black-loafers', 'Black leather loafers', 'shoes', 'Black', 'Classic', 'All season', 1, ['man', 'nonbinary']),
  defaultItem('shoes-brown-derbies', 'Brown derby shoes', 'shoes', 'Brown', 'Formal', 'All season', 2, ['man', 'nonbinary']),
  defaultItem('shoes-black-boots', 'Black ankle boots', 'shoes', 'Black', 'Edgy', 'Autumn / Winter', 3, ['man', 'nonbinary']),
  defaultItem('shoes-nude-pumps', 'Nude pointed pumps', 'shoes', 'Nude', 'Elegant', 'All season', 4, ['woman', 'nonbinary']),
  defaultItem('shoes-running', 'Black running trainers', 'shoes', 'Black', 'Sporty', 'All season', 5, ['woman', 'man', 'nonbinary']),
  defaultItem('shoes-tan-sandals', 'Tan leather sandals', 'shoes', 'Tan', 'Relaxed', 'Summer', 6, ['man', 'nonbinary']),
  defaultItem('shoes-white-heels', 'White heeled sandals', 'shoes', 'White', 'Occasion', 'Spring / Summer', 7, ['woman', 'nonbinary']),
  defaultItem('shoes-burgundy-oxfords', 'Burgundy Oxford shoes', 'shoes', 'Burgundy', 'Formal', 'All season', 8, ['man', 'nonbinary']),
  ...sneakerWardrobe,

  defaultItem('jacket-charcoal-blazer', 'Charcoal tailored blazer', 'jacket', 'Charcoal', 'Smart', 'All season', 0, ['man', 'nonbinary']),
  defaultItem('jacket-denim', 'Blue denim jacket', 'jacket', 'Blue', 'Casual', 'Spring / Autumn', 1, ['man', 'nonbinary']),
  defaultItem('jacket-olive-bomber', 'Olive bomber jacket', 'jacket', 'Olive', 'Streetwear', 'Spring / Autumn', 2, ['man', 'nonbinary']),
  defaultItem('jacket-beige-trench', 'Beige trench coat', 'jacket', 'Beige', 'Classic', 'Spring / Autumn', 3, ['woman', 'nonbinary']),
  defaultItem('jacket-leather', 'Black leather biker jacket', 'jacket', 'Black', 'Edgy', 'Autumn / Winter', 4, ['woman', 'nonbinary']),
  defaultItem('jacket-cream-cardigan', 'Cream knit cardigan', 'jacket', 'Cream', 'Relaxed', 'Autumn / Winter', 5, ['woman', 'nonbinary']),
  defaultItem('jacket-navy-overshirt', 'Navy overshirt jacket', 'jacket', 'Navy', 'Smart casual', 'All season', 6, ['man', 'nonbinary']),
  defaultItem('jacket-black-puffer', 'Black lightweight puffer', 'jacket', 'Black', 'Sporty', 'Winter', 7, ['man', 'nonbinary']),
  defaultItem('jacket-camel-coat', 'Camel wool coat', 'jacket', 'Camel', 'Elegant', 'Autumn / Winter', 8, ['man', 'nonbinary']),

  defaultItem('accessory-silver-watch', 'Silver dress watch', 'accessory', 'Silver', 'Classic', 'All season', 0, ['man', 'nonbinary']),
  defaultItem('accessory-black-belt', 'Black leather belt', 'accessory', 'Black', 'Essential', 'All season', 1, ['man', 'nonbinary']),
  defaultItem('accessory-tan-tote', 'Tan structured tote', 'accessory', 'Tan', 'Smart', 'All season', 2, ['woman', 'nonbinary']),
  defaultItem('accessory-sunglasses', 'Black sunglasses', 'accessory', 'Black', 'Classic', 'Spring / Summer', 3, ['woman', 'man', 'nonbinary']),
  defaultItem('accessory-silk-scarf', 'Patterned silk scarf', 'accessory', 'Multicolor', 'Elegant', 'All season', 4, ['woman', 'nonbinary']),
  defaultItem('accessory-cap', 'Neutral baseball cap', 'accessory', 'Beige', 'Casual', 'All season', 5, ['man', 'nonbinary']),
  defaultItem('accessory-clutch', 'Black evening clutch', 'accessory', 'Black', 'Evening', 'All season', 6, ['woman', 'nonbinary']),
  defaultItem('accessory-gold-chain', 'Delicate gold chain', 'accessory', 'Gold', 'Minimal', 'All season', 7, ['woman', 'nonbinary']),
  defaultItem('accessory-crossbody', 'Brown leather crossbody bag', 'accessory', 'Brown', 'Casual', 'All season', 8, ['woman', 'man', 'nonbinary']),
];

// Only these old demo records are removed when restoring existing browser data.
export const legacyDemoOutfitIds: string[] = ['o1', 'o2', 'o3'];
