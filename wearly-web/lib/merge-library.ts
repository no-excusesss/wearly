import { migrateLibrary } from './library';
import type { LibraryState, Outfit } from './types';

// Preserve both versions on ID collisions, and remap all local references.
// Stable namespaces make a repeated migration idempotent, not duplicative.
export function mergeLibraries(
  remote: LibraryState | null,
  local: LibraryState,
  sourceId: string,
): LibraryState {
  const incoming = migrateLibrary(local);
  if (!remote) return incoming;
  const cloud = migrateLibrary(remote);
  const canonical = (value: unknown): string =>
    JSON.stringify(value, (_, entry) =>
      entry && typeof entry === 'object' && !Array.isArray(entry)
        ? Object.fromEntries(
            Object.entries(entry).sort(([a], [b]) => a.localeCompare(b)),
          )
        : entry,
    );

  function combine<T extends { id: string }>(existing: T[], entries: T[]) {
    const result = [...existing];
    const byId = new Map(existing.map((entry) => [entry.id, entry]));
    const ids = new Map<string, string>();
    for (const entry of entries) {
      let id = entry.id;
      let suffix = 0;
      while (
        byId.has(id) &&
        canonical(byId.get(id)) !== canonical({ ...entry, id })
      ) {
        id = `local-${sourceId}-${entry.id}${suffix ? `-${suffix}` : ''}`;
        suffix++;
      }
      ids.set(entry.id, id);
      if (!byId.has(id)) {
        const copy = { ...entry, id };
        byId.set(id, copy);
        result.push(copy);
      }
    }
    return { result, ids };
  }
  const wardrobe = combine(cloud.wardrobe, incoming.wardrobe);
  const itemId = (id: string) => wardrobe.ids.get(id) ?? id;
  const mapOutfitItems = (outfit: Outfit): Outfit => ({
    ...outfit,
    items: outfit.items.map((item) => ({ ...item, id: itemId(item.id) })),
  });
  const outfits = combine(cloud.outfits, incoming.outfits.map(mapOutfitItems));
  const outfitId = (id: string) => outfits.ids.get(id) ?? id;
  const trips = combine(
    cloud.trips,
    incoming.trips.map((trip) => ({
      ...trip,
      packedItemIds: trip.packedItemIds.map(itemId),
    })),
  );
  return {
    ...cloud,
    wardrobe: wardrobe.result,
    outfits: outfits.result,
    trips: trips.result,
    plans: combine(
      cloud.plans,
      incoming.plans.map((plan) => ({
        ...plan,
        outfitId: outfitId(plan.outfitId),
        tripId: plan.tripId
          ? (trips.ids.get(plan.tripId) ?? plan.tripId)
          : undefined,
      })),
    ).result,
    feedback: combine(
      cloud.feedback,
      incoming.feedback.map((entry) => ({
        ...entry,
        outfitId: outfitId(entry.outfitId),
        itemIds: entry.itemIds.map(itemId),
      })),
    ).result,
    wearEvents: combine(
      cloud.wearEvents,
      incoming.wearEvents.map((event) => ({
        ...event,
        outfitId: outfitId(event.outfitId),
        outfit: {
          ...mapOutfitItems(event.outfit),
          id: outfitId(event.outfit.id),
        },
      })),
    ).result,
  };
}
