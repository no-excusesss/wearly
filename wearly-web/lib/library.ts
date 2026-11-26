import { legacyDemoOutfitIds } from './data';
import {
  correctRequestedSneakerColour,
  refreshRequestedSneakerImage,
  SNEAKER_CATALOG_VERSION,
  SNEAKER_COLOUR_VERSION,
  upgradeSneakerWardrobe,
} from './sneaker-catalog';
import type { LibraryState, Profile } from './types';
import { isImageSource } from './image-source';

export const emptyLibrary = (): LibraryState => ({
  wardrobe: [],
  outfits: [],
  feedback: [],
  wearEvents: [],
  plans: [],
  trips: [],
  settings: { reminders: false, reminderTime: '08:00' },
  seedVersion: 3,
  sneakerCatalogVersion: SNEAKER_CATALOG_VERSION,
  sneakerColourVersion: SNEAKER_COLOUR_VERSION,
});
export const libraryKey = (id: string) => `wearly-library:${id}`;
export function migrateLibrary(raw: Partial<LibraryState>): LibraryState {
  const next = { ...emptyLibrary(), ...raw };
  const updateItem = (item: LibraryState['wardrobe'][number]) =>
    (raw.sneakerColourVersion ?? 0) < SNEAKER_COLOUR_VERSION
      ? correctRequestedSneakerColour(item)
      : item;
  // Restoring or upgrading a library must never opt someone into sample items.
  // Existing clothes (including previously imported samples) remain theirs.
  const wardrobe = raw.wardrobe ?? [];
  next.wardrobe = upgradeSneakerWardrobe(
    wardrobe,
    raw.sneakerCatalogVersion,
  ).map(updateItem);
  next.outfits = (raw.outfits ?? [])
    .filter((outfit) => !legacyDemoOutfitIds.includes(outfit.id))
    .map((outfit) => ({
      ...outfit,
      items: outfit.items.map((item) =>
        updateItem(
          (raw.sneakerCatalogVersion ?? 0) < SNEAKER_CATALOG_VERSION
            ? refreshRequestedSneakerImage(item)
            : item,
        ),
      ),
    }));
  next.wearEvents =
    raw.wearEvents ??
    next.outfits
      .filter((outfit) => outfit.status === 'worn')
      .map((outfit) => ({
        id: `legacy-wear-${outfit.id}`,
        outfitId: outfit.id,
        wornAt: outfit.wornAt ?? outfit.createdAt,
        outfit,
      }));
  next.seedVersion = 3;
  next.sneakerCatalogVersion = SNEAKER_CATALOG_VERSION;
  next.sneakerColourVersion = SNEAKER_COLOUR_VERSION;
  return next;
}
export function readLibrary(profile: Profile): LibraryState {
  const scoped = localStorage.getItem(libraryKey(profile.id));
  if (scoped) return migrateLibrary(JSON.parse(scoped));
  const legacy = localStorage.getItem('wearly-web-state');
  if (legacy) {
    const raw = JSON.parse(legacy) as Partial<LibraryState> & {
      profile?: Profile;
    };
    // The old shared cache can be claimed only by its original signed-in account.
    const owner =
      raw.profile?.id ??
      JSON.parse(localStorage.getItem('wearly-web-session') ?? 'null')?.id;
    const claimed = localStorage.getItem('wearly-legacy-owner');
    if (owner === profile.id && (!claimed || claimed === profile.id)) {
      localStorage.setItem('wearly-legacy-owner', profile.id);
      return migrateLibrary(raw);
    }
  }
  return emptyLibrary();
}
export function validateBackup(value: unknown): value is LibraryState {
  if (!value || typeof value !== 'object') return false;
  const state = value as LibraryState;
  const object = (entry: unknown): entry is Record<string, unknown> =>
    !!entry && typeof entry === 'object' && !Array.isArray(entry);
  const string = (entry: unknown) => typeof entry === 'string';
  const item = (entry: unknown) =>
    object(entry) &&
    ['id', 'name', 'color', 'style', 'season', 'createdAt', 'imageUri'].every(
      (key) => string(entry[key]),
    ) &&
    isImageSource(entry.imageUri) &&
    ['top', 'bottom', 'dress', 'shoes', 'jacket', 'accessory'].includes(
      String(entry.category),
    ) &&
    (entry.price === undefined ||
      (typeof entry.price === 'number' &&
        Number.isFinite(entry.price) &&
        entry.price >= 0)) &&
    (entry.currency === undefined ||
      ['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'GHS', 'ZAR'].includes(
        String(entry.currency),
      )) &&
    (entry.audience === undefined ||
      (Array.isArray(entry.audience) &&
        entry.audience.every((gender) =>
          ['man', 'woman', 'nonbinary'].includes(String(gender)),
        ))) &&
    (entry.availability === undefined ||
      ['clean', 'wash', 'packed', 'unavailable'].includes(
        String(entry.availability),
      ));
  const outfit = (entry: unknown): boolean =>
    object(entry) &&
    string(entry.id) &&
    string(entry.createdAt) &&
    [
      'work',
      'casual',
      'date',
      'party',
      'wedding',
      'travel',
      'dinner',
      'interview',
      'gym',
      'custom',
    ].includes(String(entry.occasion)) &&
    Array.isArray(entry.items) &&
    entry.items.every(item) &&
    Array.isArray(entry.moods) &&
    entry.moods.every((mood) =>
      [
        'simple',
        'comfortable',
        'confident',
        'elegant',
        'bold',
        'relaxed',
        'classy',
        'trendy',
      ].includes(String(mood)),
    ) &&
    (entry.customOccasion === undefined ||
      (object(entry.customOccasion) &&
        string(entry.customOccasion.name) &&
        string(entry.customOccasion.details)));
  const optionalArray = (
    key: keyof LibraryState,
    check: (entry: unknown) => boolean,
  ) =>
    state[key] === undefined ||
    (Array.isArray(state[key]) && (state[key] as unknown[]).every(check));
  return (
    Array.isArray(state.wardrobe) &&
    state.wardrobe.length <= 5000 &&
    state.wardrobe.every(item) &&
    Array.isArray(state.outfits) &&
    state.outfits.length <= 10000 &&
    state.outfits.every(outfit) &&
    optionalArray(
      'wearEvents',
      (entry) =>
        object(entry) &&
        string(entry.id) &&
        string(entry.outfitId) &&
        string(entry.wornAt) &&
        Number.isFinite(new Date(String(entry.wornAt)).getTime()) &&
        outfit(entry.outfit),
    ) &&
    optionalArray(
      'feedback',
      (entry) =>
        object(entry) &&
        string(entry.id) &&
        string(entry.outfitId) &&
        Array.isArray(entry.itemIds) &&
        entry.itemIds.every(string) &&
        ['love', 'not-my-style', 'too-formal', 'too-warm'].includes(
          String(entry.reason),
        ),
    ) &&
    optionalArray(
      'plans',
      (entry) =>
        object(entry) &&
        ['id', 'date', 'time', 'title', 'outfitId', 'occasion', 'notes'].every(
          (key) => string(entry[key]),
        ) &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date)) &&
        /^\d{2}:\d{2}$/.test(String(entry.time)),
    ) &&
    optionalArray(
      'trips',
      (entry) =>
        object(entry) &&
        ['id', 'name', 'startDate', 'endDate', 'notes'].every((key) =>
          string(entry[key]),
        ) &&
        Array.isArray(entry.packedItemIds) &&
        entry.packedItemIds.every(string),
    ) &&
    (state.settings === undefined ||
      (object(state.settings) &&
        typeof state.settings.reminders === 'boolean' &&
        /^\d{2}:\d{2}$/.test(state.settings.reminderTime)))
  );
}
