const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => typeof value === 'string';
const categories = ['top', 'bottom', 'dress', 'shoes', 'jacket', 'accessory'];
const occasions = [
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
];
const item = (value: unknown): boolean =>
  object(value) &&
  ['id', 'name', 'imageUri', 'color', 'style', 'season', 'createdAt'].every(
    (key) => text(value[key]),
  ) &&
  categories.includes(String(value.category)) &&
  (value.availability === undefined ||
    ['clean', 'wash', 'packed', 'unavailable'].includes(
      String(value.availability),
    )) &&
  (value.audience === undefined ||
    (Array.isArray(value.audience) &&
      value.audience.every((gender) =>
        ['man', 'woman', 'nonbinary'].includes(String(gender)),
      ))) &&
  (value.price === undefined ||
    (typeof value.price === 'number' &&
      Number.isFinite(value.price) &&
      value.price >= 0)) &&
  (value.currency === undefined ||
    ['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'GHS', 'ZAR'].includes(
      String(value.currency),
    ));
const outfit = (value: unknown): boolean =>
  object(value) &&
  text(value.id) &&
  text(value.createdAt) &&
  occasions.includes(String(value.occasion)) &&
  Array.isArray(value.items) &&
  value.items.every(item) &&
  Array.isArray(value.moods) &&
  value.moods.every(text) &&
  (value.customOccasion === undefined ||
    (object(value.customOccasion) &&
      text(value.customOccasion.name) &&
      text(value.customOccasion.details)));
export function validState(state: unknown): state is Record<string, unknown> {
  if (
    !object(state) ||
    !Array.isArray(state.wardrobe) ||
    !Array.isArray(state.outfits) ||
    !state.wardrobe.every(item) ||
    !state.outfits.every(outfit)
  )
    return false;
  const optional = (key: string, check: (entry: unknown) => boolean) =>
    state[key] === undefined ||
    (Array.isArray(state[key]) && (state[key] as unknown[]).every(check));
  return (
    optional(
      'wearEvents',
      (entry) =>
        object(entry) &&
        text(entry.id) &&
        text(entry.outfitId) &&
        text(entry.wornAt) &&
        Number.isFinite(new Date(String(entry.wornAt)).getTime()) &&
        outfit(entry.outfit),
    ) &&
    optional(
      'plans',
      (entry) =>
        object(entry) &&
        ['id', 'date', 'time', 'title', 'outfitId', 'occasion', 'notes'].every(
          (key) => text(entry[key]),
        ) &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date)) &&
        /^\d{2}:\d{2}$/.test(String(entry.time)),
    ) &&
    optional(
      'trips',
      (entry) =>
        object(entry) &&
        ['id', 'name', 'startDate', 'endDate', 'notes'].every((key) =>
          text(entry[key]),
        ) &&
        Array.isArray(entry.packedItemIds) &&
        entry.packedItemIds.every(text),
    ) &&
    optional(
      'feedback',
      (entry) =>
        object(entry) &&
        text(entry.id) &&
        text(entry.outfitId) &&
        Array.isArray(entry.itemIds) &&
        entry.itemIds.every(text) &&
        ['love', 'not-my-style', 'too-formal', 'too-warm'].includes(
          String(entry.reason),
        ),
    ) &&
    (state.settings === undefined ||
      (object(state.settings) &&
        typeof state.settings.reminders === 'boolean' &&
        /^\d{2}:\d{2}$/.test(String(state.settings.reminderTime))))
  );
}
