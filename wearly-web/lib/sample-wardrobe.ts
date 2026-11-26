import { seedWardrobe } from './data';
import { itemMatchesGender } from './gender';
import type { Gender, LibraryState } from './types';

/** Explicit, additive import. Stable catalogue IDs preserve edits on repeat imports. */
export function importSampleWardrobe(state: LibraryState, gender: Gender): LibraryState {
  const existingIds = new Set(state.wardrobe.map((item) => item.id));
  const samples = seedWardrobe.filter(
    (item) => itemMatchesGender(item, gender) && !existingIds.has(item.id),
  );
  if (!samples.length) return state;
  const createdAt = new Date().toISOString();
  return {
    ...state,
    wardrobe: [...state.wardrobe, ...samples.map((item) => ({ ...item, createdAt }))],
  };
}
