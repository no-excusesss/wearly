import type { Profile } from './types';

export const profileFields = [
  'name',
  'gender',
  'avatarUrl',
  'styles',
  'moods',
] as const;
export type ProfileField = (typeof profileFields)[number];
export const isProfileField = (field: string): field is ProfileField =>
  (profileFields as readonly string[]).includes(field);
export const isSyncableAvatar = (value: unknown) =>
  typeof value === 'string' &&
  value.length <= 1_000_000 &&
  /^(https?:\/\/|data:image\/(jpeg|png|webp);base64,)/.test(value);
export function readProfileFields(
  raw: string | null,
): ProfileField[] | undefined {
  try {
    const fields: unknown = JSON.parse(raw ?? 'null');
    return Array.isArray(fields)
      ? fields.filter(
          (field): field is ProfileField =>
            typeof field === 'string' && isProfileField(field),
        )
      : undefined;
  } catch {
    return undefined;
  }
}

export function buildProfilePatch(profile: Profile, fields?: ProfileField[]) {
  const patch: Record<string, unknown> = {};
  for (const field of fields ?? profileFields) {
    if (field === 'avatarUrl') {
      if (isSyncableAvatar(profile.avatarUrl))
        patch.avatarUrl = profile.avatarUrl;
      else if (fields && !profile.avatarUrl?.trim()) patch.avatarUrl = null;
      else if (fields)
        throw new Error(
          'Choose a JPG, PNG or WEBP profile photo before syncing it.',
        );
      // Old device-only photo references are preserved on the backend, not
      // resent with unrelated name/gender changes or silently deleted.
    } else
      patch[
        field === 'styles'
          ? 'stylePreferences'
          : field === 'moods'
            ? 'moodPreferences'
            : field
      ] = profile[field];
  }
  return patch;
}
