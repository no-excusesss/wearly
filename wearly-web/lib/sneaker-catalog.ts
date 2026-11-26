import type { WardrobeItem } from './types';

export const SNEAKER_CATALOG_VERSION = 1;
export const SNEAKER_COLOUR_VERSION = 1;

const catalog = [
  { slug: 'air-jordan-1-mid', name: 'Air Jordan 1 Mid', color: 'Black / White / Red', match: /\b(?:air )?jordan\s*1\s*mid\b/, replaceImage: true },
  { slug: 'air-jordan-4-retro', name: 'Air Jordan 4 Retro', color: 'White / Grey / Black', match: /\b(?:air )?jordan\s*4(?:\s+retro)?\b/, replaceImage: true },
  { slug: 'air-jordan-3-retro', name: 'Air Jordan 3 Retro', color: 'White / Grey / Red', match: /\b(?:air )?jordan\s*3(?:\s+retro)?\b/ },
  { slug: 'nike-sb-dunk-low', name: 'Nike SB Dunk Low', color: 'Black / White', match: /\b(?:nike )?(?:sb\s+dunk\s+low|dunk\s+low\s+sb|nike\s+low\s+sb)\b/ },
  { slug: 'nike-air-force-1-low', name: 'Nike Air Force 1 Low', color: 'White', match: /\b(?:nike )?air\s*force\s*1\b/ },
  { slug: 'nike-air-max-90', name: 'Nike Air Max 90', color: 'White / Grey / Red', match: /\b(?:nike )?air\s*max\s*90\b/ },
];

export const sneakerWardrobe: WardrobeItem[] = catalog.map((sneaker) => ({
  id: `default-shoes-${sneaker.slug}`,
  name: sneaker.name,
  imageUri: `/wardrobe/sneakers/${sneaker.slug}.png`,
  category: 'shoes',
  color: sneaker.color,
  // Lifestyle leather sneakers, not performance gym footwear.
  style: 'Casual streetwear leather sneakers',
  season: 'All season',
  isDefault: true,
  audience: ['woman', 'man', 'nonbinary'],
  createdAt: '2026-10-09T09:00:00.000Z',
}));

function findSneaker(item: WardrobeItem) {
  if (item.category !== 'shoes') return undefined;
  const name = item.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return catalog.find((sneaker) => sneaker.match.test(name));
}

export function refreshRequestedSneakerImage(item: WardrobeItem): WardrobeItem {
  const sneaker = findSneaker(item);
  if (!sneaker?.replaceImage) return item;
  // Keep the user's ID, name, metadata and ownership; replace only the photo.
  const { imagePosition: _position, imageSize: _size, ...rest } = item;
  return { ...rest, imageUri: `/wardrobe/sneakers/${sneaker.slug}.png` };
}

export function correctRequestedSneakerColour(item: WardrobeItem): WardrobeItem {
  const sneaker = findSneaker(item);
  return sneaker?.replaceImage ? { ...item, color: sneaker.color } : item;
}

export function upgradeSneakerWardrobe(items: WardrobeItem[], version = 0): WardrobeItem[] {
  // Run once, so removed sneakers stay removed and later photo edits are respected.
  if (version >= SNEAKER_CATALOG_VERSION) return items;
  const upgraded = items
    .filter((item) => {
      const sneaker = findSneaker(item);
      return !item.isDefault || !sneaker || !items.some((other) => !other.isDefault && findSneaker(other) === sneaker);
    })
    .map(refreshRequestedSneakerImage);
  return upgraded;
}
