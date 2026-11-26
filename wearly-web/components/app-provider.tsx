'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { recommendOutfit } from '@/lib/stylist';
import { mergeLibraries } from '@/lib/merge-library';
import { importSampleWardrobe } from '@/lib/sample-wardrobe';
import { isGender, itemMatchesGender, outfitMatchesGender } from '@/lib/gender';
import {
  buildProfilePatch,
  isProfileField,
  isSyncableAvatar,
  profileFields,
  readProfileFields,
} from '@/lib/profile-patch';
import { api, ApiError } from '@/lib/api';
import {
  emptyLibrary,
  libraryKey,
  migrateLibrary,
  validateBackup,
} from '@/lib/library';
import {
  persistDurableLibrary,
  readDurableLibrary,
} from '@/lib/durable-storage';
import type {
  ClothingCategory,
  Gender,
  LibraryState,
  Mood,
  OccasionId,
  Outfit,
  OutfitPlan,
  Profile,
  StyleFeedback,
  StylingOptions,
  Trip,
  WardrobeItem,
  WearEvent,
} from '@/lib/types';

type WardrobeDraft = Omit<WardrobeItem, 'id' | 'createdAt'>;
type AuthMode = 'local' | 'cloud';
type SyncStatus =
  'local' | 'syncing' | 'synced' | 'offline' | 'conflict' | 'error';
type AccountInput = {
  name: string;
  email: string;
  password: string;
  gender: Gender;
};
type StoredAccount = Profile & { passwordHash: string };
type AppContextValue = {
  isAuthReady: boolean;
  isAuthenticated: boolean;
  wardrobe: WardrobeItem[];
  outfits: Outfit[];
  wearEvents: WearEvent[];
  plans: OutfitPlan[];
  profile: Profile;
  library: LibraryState;
  authMode: AuthMode;
  syncStatus: SyncStatus;
  syncMessage: string;
  retrySync: () => void;
  loadCloudCopy: () => Promise<void>;
  addItem: (draft: WardrobeDraft) => void;
  addItems: (drafts: WardrobeDraft[]) => void;
  importSamples: () => void;
  updateItem: (id: string, draft: Partial<WardrobeDraft>) => void;
  deleteItem: (id: string) => void;
  generateOutfit: (
    occasion: OccasionId,
    moods: Mood[],
    categories: ClothingCategory[],
    customOccasion?: { name: string; details: string },
    options?: StylingOptions,
  ) => Outfit;
  createOutfitVariant: (
    source: Outfit,
    items: WardrobeItem[],
    explanation: string,
  ) => Outfit;
  saveOutfit: (id: string) => void;
  wearOutfit: (id: string) => void;
  giveFeedback: (outfit: Outfit, reason: StyleFeedback['reason']) => void;
  addPlan: (plan: Omit<OutfitPlan, 'id'>) => void;
  deletePlan: (id: string) => void;
  addTrip: (trip: Omit<Trip, 'id'>) => string;
  updateTrip: (id: string, updates: Partial<Trip>) => void;
  deleteTrip: (id: string) => void;
  updateSettings: (updates: Partial<LibraryState['settings']>) => void;
  importBackup: (value: unknown) => void;
  exportBackup: () => void;
  updateProfile: (updates: Partial<Profile>) => void;
  changePassword: (currentPassword: string, password: string) => Promise<void>;
  connectCloud: (password: string) => Promise<void>;
  connectExistingCloud: (
    localPassword: string,
    backendPassword: string,
    gender?: Gender,
  ) => Promise<void>;
  signUp: (input: AccountInput) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signOut: () => void;
};

const defaultProfile: Profile = {
  id: 'demo-user',
  name: 'Jordan Ellis',
  email: 'jordan@wearly.co',
  gender: 'nonbinary',
  styles: [],
  moods: ['confident', 'comfortable'],
};
// Legacy local accounts remain recoverable for migration; new accounts are
// always created by the backend, in development and production alike.
const legacyLocalAllowed =
  process.env.NODE_ENV !== 'production' ||
  process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
const profileKey = (id: string) => `wearly-profile:${id}`;
const dirtyKey = (id: string) => `wearly-dirty:${id}`;
const revisionKey = (id: string) => `wearly-revision:${id}`;
const profileDirtyKey = (id: string) => `wearly-profile-dirty:${id}`;
const profileFieldsKey = (id: string) => `wearly-profile-fields:${id}`;
const serializeProfile = (user: Record<string, unknown>): Profile => {
  const styles = user.stylePreferences ?? user.styles;
  const moods = user.moodPreferences ?? user.moods;
  return {
    id: String(user.id),
    name: String(user.name),
    email: String(user.email),
    gender: ['man', 'woman', 'nonbinary'].includes(String(user.gender))
      ? (user.gender as Gender)
      : 'nonbinary',
    avatarUrl: typeof user.avatarUrl === 'string' ? user.avatarUrl : undefined,
    styles: Array.isArray(styles)
      ? styles.filter((value): value is string => typeof value === 'string')
      : [],
    moods: Array.isArray(moods)
      ? moods.filter((value): value is Mood =>
          [
            'simple',
            'comfortable',
            'confident',
            'elegant',
            'bold',
            'relaxed',
            'classy',
            'trendy',
          ].includes(String(value)),
        )
      : [],
  };
};
async function hashPassword(password: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password)),
    ),
  )
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}
const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [library, setLibrary] = useState<LibraryState>(emptyLibrary);
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [hydrated, setHydrated] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [mode, setMode] = useState<AuthMode>('local');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncMessage, setSyncMessage] = useState('');
  const [cloudReady, setCloudReady] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const revision = useRef(0);
  const generation = useRef(0);
  const lastSynced = useRef('');
  const saving = useRef(false);
  const libraryRef = useRef(library);
  const profileRef = useRef(profile);
  libraryRef.current = library;
  profileRef.current = profile;

  async function activate(
    account: Profile,
    authMode: AuthMode,
    confirmed?: { state: LibraryState; revision: number },
  ) {
    const epoch = ++generation.current;
    lastSynced.current = '';
    revision.current = Number(
      localStorage.getItem(revisionKey(account.id)) ?? 0,
    );
    setCloudReady(false);
    const local = migrateLibrary(await readDurableLibrary(account));
    let next = local;
    let ready = false;
    let status: SyncStatus = authMode === 'local' ? 'local' : 'offline';
    let message = '';
    if (authMode === 'cloud' && confirmed) {
      next = confirmed.state;
      revision.current = confirmed.revision;
      ready = true;
      status = 'synced';
      lastSynced.current = JSON.stringify(next);
    } else if (authMode === 'cloud') {
      try {
        const remote = await api<{
          state: LibraryState | null;
          revision: number;
        }>('/me/state');
        if (epoch !== generation.current) return;
        const pending = localStorage.getItem(dirtyKey(account.id)) === 'true';
        const cachedRevision = Number(
          localStorage.getItem(revisionKey(account.id)) ?? 0,
        );
        revision.current = remote.revision;
        if (pending && remote.state && cachedRevision !== remote.revision) {
          status = 'conflict';
          message =
            'Another device changed your wardrobe. Export your local backup before loading the cloud copy.';
        } else {
          next =
            pending || !remote.state ? local : migrateLibrary(remote.state);
          ready = true;
          status = remote.state && !pending ? 'synced' : 'syncing';
          lastSynced.current =
            remote.state && !pending ? JSON.stringify(next) : '';
        }
      } catch (error) {
        message =
          error instanceof Error
            ? error.message
            : 'The backend is unavailable.';
        if (error instanceof ApiError && error.status === 401) throw error;
      }
    }
    if (epoch !== generation.current) return;
    const pendingProfile =
      !confirmed && localStorage.getItem(profileDirtyKey(account.id)) === 'true'
        ? localStorage.getItem(profileKey(account.id))
        : null;
    const activeProfile = pendingProfile
      ? ({
          ...JSON.parse(pendingProfile),
          id: account.id,
          email: account.email,
        } as Profile)
      : account;
    setProfile(activeProfile);
    setLibrary(next);
    setMode(authMode);
    setAuthenticated(true);
    setSyncStatus(
      pendingProfile && authMode === 'cloud' && status === 'synced'
        ? 'syncing'
        : status,
    );
    setSyncMessage(message);
    setCloudReady(ready);
    localStorage.setItem('wearly-web-session', JSON.stringify(activeProfile));
    localStorage.setItem('wearly-auth-mode', authMode);
    if (ready)
      localStorage.setItem(revisionKey(account.id), String(revision.current));
  }

  useEffect(() => {
    let disposed = false;
    void (async () => {
      const cached = JSON.parse(
        localStorage.getItem('wearly-web-session') ?? 'null',
      ) as Profile | null;
      const cachedMode = localStorage.getItem(
        'wearly-auth-mode',
      ) as AuthMode | null;
      try {
        if (localStorage.getItem('wearly-pending-logout') === 'true') {
          try {
            await api('/auth/logout', { method: 'POST' });
          } catch (error) {
            if (!(error instanceof ApiError && error.status === 401))
              throw new ApiError(
                'Sign out is pending until the backend reconnects.',
                401,
              );
          }
          localStorage.removeItem('wearly-pending-logout');
          throw new ApiError('Signed out.', 401);
        }
        if (legacyLocalAllowed && cached && cachedMode !== 'cloud')
          await activate(cached, 'local');
        else {
          const result = await api<{ user: Record<string, unknown> }>(
            '/auth/me',
          );
          if (!disposed) await activate(serializeProfile(result.user), 'cloud');
        }
      } catch (error) {
        // Offline access is only to the cached account. It never grants API access.
        if (
          !disposed &&
          cached &&
          !(error instanceof ApiError && error.status === 401)
        ) {
          setProfile(cached);
          setLibrary(migrateLibrary(await readDurableLibrary(cached)));
          setMode(cachedMode ?? 'local');
          setAuthenticated(true);
          setSyncStatus('offline');
          setSyncMessage(
            'Using this account’s cached wardrobe. Reconnect to sync.',
          );
        }
      } finally {
        if (!disposed) setHydrated(true);
      }
    })();
    return () => {
      disposed = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !authenticated) return;
    let fallbackSaved = false;
    const id = profile.id;
    void persistDurableLibrary(id, library).catch(() => {
      if (!fallbackSaved && profileRef.current.id === id) {
        setSyncStatus('error');
        setSyncMessage(
          'Browser storage is full or unavailable. Export a backup before closing the app.',
        );
      }
    });
    try {
      if (JSON.stringify(library) !== lastSynced.current)
        localStorage.setItem(dirtyKey(profile.id), 'true');
      localStorage.setItem(profileKey(profile.id), JSON.stringify(profile));
      localStorage.setItem(libraryKey(profile.id), JSON.stringify(library));
      fallbackSaved = true;
      // Kept as a migration/backup mirror, never used as another account’s store.
      localStorage.setItem(
        'wearly-web-state',
        JSON.stringify({ ...library, profile }),
      );
      if (JSON.stringify(library) !== lastSynced.current)
        localStorage.setItem(dirtyKey(profile.id), 'true');
    } catch {
      /* IndexedDB remains the primary store when the small legacy mirror fills. */
    }
  }, [authenticated, hydrated, library, profile]);

  useEffect(() => {
    const retry = () => setSyncTick((tick) => tick + 1);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);

  useEffect(() => {
    if (
      !authenticated ||
      mode !== 'cloud' ||
      !hydrated ||
      syncStatus === 'conflict'
    )
      return;
    const epoch = generation.current;
    const timer = window.setTimeout(async () => {
      if (saving.current) return;
      saving.current = true;
      const snapshot = libraryRef.current;
      const account = profileRef.current;
      const serialized = JSON.stringify(snapshot);
      try {
        if (!cloudReady) {
          const remote = await api<{
            state: LibraryState | null;
            revision: number;
          }>('/me/state');
          if (epoch !== generation.current) return;
          const cachedRevision = Number(
            localStorage.getItem(revisionKey(account.id)) ?? 0,
          );
          if (remote.state && remote.revision !== cachedRevision)
            throw new ApiError(
              'Another device changed your wardrobe. Export a backup, then load the cloud copy.',
              409,
            );
          revision.current = remote.revision;
          setCloudReady(true);
        }
        if (localStorage.getItem(profileDirtyKey(account.id)) === 'true') {
          await api(`/users/${account.id}`, {
            method: 'PATCH',
            body: JSON.stringify(
              buildProfilePatch(
                account,
                readProfileFields(
                  localStorage.getItem(profileFieldsKey(account.id)),
                ),
              ),
            ),
          });
          if (epoch !== generation.current) return;
          if (JSON.stringify(account) === JSON.stringify(profileRef.current)) {
            localStorage.removeItem(profileDirtyKey(account.id));
            localStorage.removeItem(profileFieldsKey(account.id));
          }
        }
        if (serialized === lastSynced.current) {
          setSyncStatus('synced');
          setSyncMessage('');
          return;
        }
        setSyncStatus('syncing');
        const result = await api<{ revision: number }>('/me/state', {
          method: 'PUT',
          body: JSON.stringify({
            state: snapshot,
            expectedRevision: revision.current,
            expectedAccountId: account.id,
          }),
        });
        if (epoch !== generation.current) return;
        revision.current = result.revision;
        lastSynced.current = serialized;
        localStorage.setItem(revisionKey(account.id), String(result.revision));
        if (serialized === JSON.stringify(libraryRef.current))
          localStorage.removeItem(dirtyKey(account.id));
        setSyncStatus('synced');
        setSyncMessage('');
      } catch (error) {
        if (epoch !== generation.current) return;
        const conflict = error instanceof ApiError && error.status === 409;
        setSyncStatus(conflict ? 'conflict' : 'offline');
        setSyncMessage(
          error instanceof Error
            ? error.message
            : 'Changes are saved on this device and will sync when the backend returns.',
        );
      } finally {
        saving.current = false;
        if (
          epoch !== generation.current ||
          JSON.stringify(libraryRef.current) !== serialized ||
          JSON.stringify(account) !== JSON.stringify(profileRef.current)
        )
          setSyncTick((tick) => tick + 1);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [authenticated, hydrated, mode, library, profile, cloudReady, syncTick]);

  const visibleWardrobe = useMemo(
    () =>
      library.wardrobe.filter((item) =>
        itemMatchesGender(item, profile.gender),
      ),
    [library.wardrobe, profile.gender],
  );
  const visibleOutfits = useMemo(
    () =>
      library.outfits.filter((outfit) =>
        outfitMatchesGender(outfit, profile.gender),
      ),
    [library.outfits, profile.gender],
  );
  const visibleWearEvents = useMemo(
    () =>
      library.wearEvents.filter((event) =>
        outfitMatchesGender(event.outfit, profile.gender),
      ),
    [library.wearEvents, profile.gender],
  );
  const visiblePlans = useMemo(() => {
    const looks = new Map(library.outfits.map((outfit) => [outfit.id, outfit]));
    return library.plans.filter((plan) => {
      const look = looks.get(plan.outfitId);
      return !look || outfitMatchesGender(look, profile.gender);
    });
  }, [library.plans, library.outfits, profile.gender]);
  const value: AppContextValue = {
    isAuthReady: hydrated,
    isAuthenticated: authenticated,
    wardrobe: visibleWardrobe,
    outfits: visibleOutfits,
    wearEvents: visibleWearEvents,
    plans: visiblePlans,
    profile,
    library,
    authMode: mode,
    syncStatus,
    syncMessage,
    retrySync: () => {
      if (mode === 'cloud' && syncStatus !== 'conflict')
        setSyncStatus('syncing');
      setSyncTick((tick) => tick + 1);
    },
    async loadCloudCopy() {
      const result = await api<{
        state: LibraryState | null;
        revision: number;
      }>('/me/state');
      revision.current = result.revision;
      const next = result.state ? migrateLibrary(result.state) : emptyLibrary();
      lastSynced.current = JSON.stringify(next);
      localStorage.removeItem(dirtyKey(profile.id));
      localStorage.setItem(revisionKey(profile.id), String(result.revision));
      setLibrary(next);
      setCloudReady(true);
      setSyncStatus('synced');
      setSyncMessage('');
    },
    addItem(draft) {
      const item = {
        ...draft,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      setLibrary((state) => ({
        ...state,
        wardrobe: [item, ...state.wardrobe],
      }));
    },
    addItems(drafts) {
      const items = drafts.map((draft) => ({
        ...draft,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      }));
      setLibrary((state) => ({
        ...state,
        wardrobe: [...items, ...state.wardrobe],
      }));
    },
    importSamples() {
      setLibrary((state) => importSampleWardrobe(state, profile.gender));
    },
    updateItem(id, draft) {
      const update = (item: WardrobeItem) =>
        item.id === id ? { ...item, ...draft } : item;
      setLibrary((state) => ({
        ...state,
        wardrobe: state.wardrobe.map(update),
        outfits: state.outfits.map((outfit) => ({
          ...outfit,
          items: outfit.items.map(update),
        })),
      }));
    },
    deleteItem(id) {
      setLibrary((state) => ({
        ...state,
        wardrobe: state.wardrobe.filter((item) => item.id !== id),
      }));
    },
    generateOutfit(
      occasion,
      selectedMoods,
      selectedCategories,
      customOccasion,
      options,
    ) {
      const recommendation = recommendOutfit({
        occasion,
        moods: selectedMoods,
        wardrobe: visibleWardrobe,
        selectedCategories,
        history: visibleOutfits,
        customOccasion,
        profileStyles: profile.styles,
        feedback: library.feedback,
        wearEvents: visibleWearEvents,
        ...options,
      });
      const outfit: Outfit = {
        id: crypto.randomUUID(),
        occasion,
        moods: selectedMoods,
        items: recommendation?.items ?? [],
        explanation:
          recommendation?.explanation ??
          'No complete, suitable look meets this brief. Check available tops/bottoms or a dress, suitable shoes, and your locked pieces.',
        createdAt: new Date().toISOString(),
        status: 'recommended',
        saved: false,
        customOccasion,
      };
      if (outfit.items.length)
        setLibrary((state) => ({
          ...state,
          outfits: [outfit, ...state.outfits],
        }));
      return outfit;
    },
    createOutfitVariant(source, items, explanation) {
      // New identity preserves saved looks, plans and immutable wear history.
      const variant: Outfit = {
        ...source,
        id: crypto.randomUUID(),
        items,
        explanation,
        createdAt: new Date().toISOString(),
        status: 'recommended',
        wornAt: undefined,
        saved: false,
      };
      setLibrary((state) => ({
        ...state,
        outfits: [variant, ...state.outfits],
      }));
      return variant;
    },
    saveOutfit(id) {
      setLibrary((state) => ({
        ...state,
        outfits: state.outfits.map((outfit) =>
          outfit.id === id ? { ...outfit, saved: !outfit.saved } : outfit,
        ),
      }));
    },
    wearOutfit(id) {
      const outfit = library.outfits.find((entry) => entry.id === id);
      if (!outfit) return;
      const wornAt = new Date().toISOString();
      const event = {
        id: crypto.randomUUID(),
        outfitId: id,
        wornAt,
        outfit: { ...outfit, status: 'worn' as const, wornAt },
      };
      setLibrary((state) => ({
        ...state,
        wearEvents: [event, ...state.wearEvents],
        outfits: state.outfits.map((entry) =>
          entry.id === id ? { ...entry, status: 'worn', wornAt } : entry,
        ),
      }));
    },
    giveFeedback(outfit, reason) {
      const entry: StyleFeedback = {
        id: crypto.randomUUID(),
        outfitId: outfit.id,
        itemIds: outfit.items.map((item) => item.id),
        occasion: outfit.occasion,
        reason,
        createdAt: new Date().toISOString(),
      };
      setLibrary((state) => ({
        ...state,
        feedback: [
          entry,
          ...state.feedback.filter(
            (feedback) =>
              !(feedback.outfitId === outfit.id && feedback.reason === reason),
          ),
        ],
      }));
    },
    addPlan(plan) {
      const next = { ...plan, id: crypto.randomUUID() };
      setLibrary((state) => ({ ...state, plans: [...state.plans, next] }));
    },
    deletePlan(id) {
      setLibrary((state) => ({
        ...state,
        plans: state.plans.filter((plan) => plan.id !== id),
      }));
    },
    addTrip(trip) {
      const id = crypto.randomUUID();
      setLibrary((state) => ({
        ...state,
        trips: [...state.trips, { ...trip, id }],
      }));
      return id;
    },
    updateTrip(id, updates) {
      setLibrary((state) => ({
        ...state,
        trips: state.trips.map((trip) =>
          trip.id === id ? { ...trip, ...updates, id } : trip,
        ),
      }));
    },
    deleteTrip(id) {
      setLibrary((state) => ({
        ...state,
        trips: state.trips.filter((trip) => trip.id !== id),
        plans: state.plans.filter((plan) => plan.tripId !== id),
      }));
    },
    updateSettings(updates) {
      setLibrary((state) => ({
        ...state,
        settings: { ...state.settings, ...updates },
      }));
    },
    importBackup(value) {
      const raw = (value as { library?: unknown })?.library ?? value;
      if (!validateBackup(raw))
        throw new Error('This is not a valid Wearly wardrobe backup.');
      setLibrary(migrateLibrary(raw));
    },
    exportBackup() {
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              { version: 1, exportedAt: new Date().toISOString(), library },
              null,
              2,
            ),
          ],
          { type: 'application/json' },
        ),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `wearly-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    updateProfile(updates) {
      if (updates.gender !== undefined && !isGender(updates.gender)) return;
      const next = {
        ...profileRef.current,
        ...updates,
        id: profile.id,
        email: profile.email,
      };
      profileRef.current = next;
      setProfile(next);
      const wasDirty =
        localStorage.getItem(profileDirtyKey(profile.id)) === 'true';
      const pending =
        readProfileFields(localStorage.getItem(profileFieldsKey(profile.id))) ??
        (wasDirty
          ? profileFields.filter(
              (field) =>
                field !== 'avatarUrl' || isSyncableAvatar(next.avatarUrl),
            )
          : []);
      localStorage.setItem(
        profileFieldsKey(profile.id),
        JSON.stringify([
          ...new Set([
            ...pending,
            ...Object.keys(updates).filter(isProfileField),
          ]),
        ]),
      );
      localStorage.setItem('wearly-web-session', JSON.stringify(next));
      localStorage.setItem(profileKey(profile.id), JSON.stringify(next));
      localStorage.setItem(profileDirtyKey(profile.id), 'true');
      setSyncStatus(mode === 'cloud' ? 'syncing' : 'local');
      if (mode === 'local') {
        const accounts = JSON.parse(
          localStorage.getItem('wearly-local-accounts') ?? '[]',
        ) as StoredAccount[];
        localStorage.setItem(
          'wearly-local-accounts',
          JSON.stringify(
            accounts.map((entry) =>
              entry.id === profile.id ? { ...entry, ...next } : entry,
            ),
          ),
        );
      }
    },
    async changePassword(currentPassword, password) {
      if (password.length < 8) throw new Error('Use at least 8 characters.');
      if (mode === 'cloud') {
        await api('/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, password }),
        });
        return;
      }
      const accounts = JSON.parse(
        localStorage.getItem('wearly-local-accounts') ?? '[]',
      ) as StoredAccount[];
      const account = accounts.find((entry) => entry.id === profile.id);
      if (
        !account ||
        account.passwordHash !== (await hashPassword(currentPassword))
      )
        throw new Error('Your current password is incorrect.');
      account.passwordHash = await hashPassword(password);
      localStorage.setItem('wearly-local-accounts', JSON.stringify(accounts));
    },
    async connectCloud(password) {
      const accounts = JSON.parse(
        localStorage.getItem('wearly-local-accounts') ?? '[]',
      ) as StoredAccount[];
      const account = accounts.find((entry) => entry.id === profile.id);
      if (!account || account.passwordHash !== (await hashPassword(password)))
        throw new Error('Enter the current password for this local account.');
      const local = libraryRef.current;
      const result = await api<{ user: Record<string, unknown> }>(
        '/auth/signup',
        {
          method: 'POST',
          body: JSON.stringify({
            name: profile.name,
            email: profile.email,
            gender: profile.gender,
            password,
          }),
        },
      );
      const cloud = {
        ...profile,
        ...serializeProfile(result.user),
        styles: profile.styles,
        moods: profile.moods,
        avatarUrl: profile.avatarUrl,
      };
      await activate(cloud, 'cloud');
      setLibrary(local);
      setProfile(cloud);
      lastSynced.current = '';
      localStorage.setItem(dirtyKey(cloud.id), 'true');
      localStorage.setItem(profileDirtyKey(cloud.id), 'true');
      localStorage.setItem('wearly-web-session', JSON.stringify(cloud));
      localStorage.setItem(`wearly-migrated:${account.id}`, cloud.id);
    },
    async connectExistingCloud(localPassword, backendPassword, selectedGender) {
      if (mode !== 'local')
        throw new Error('This account is already connected.');
      const source = profileRef.current;
      const gender = selectedGender ?? source.gender;
      if (!isGender(gender)) throw new Error('Choose a valid gender profile.');
      const epoch = generation.current;
      const accounts = JSON.parse(
        localStorage.getItem('wearly-local-accounts') ?? '[]',
      ) as StoredAccount[];
      const account = accounts.find((entry) => entry.id === source.id);
      if (
        !account ||
        account.passwordHash !== (await hashPassword(localPassword))
      )
        throw new Error('Enter the current password for this local account.');
      const local = libraryRef.current;
      await persistDurableLibrary(source.id, local).catch(() =>
        localStorage.setItem(libraryKey(source.id), JSON.stringify(local)),
      );
      const response = await api<{ user: Record<string, unknown> }>(
        '/auth/signin',
        {
          method: 'POST',
          body: JSON.stringify({
            email: source.email,
            password: backendPassword,
          }),
        },
      );
      let cloud = serializeProfile(response.user);
      if (cloud.email.toLowerCase() !== source.email.toLowerCase())
        throw new Error(
          'The backend returned a different account. Nothing was migrated.',
        );
      if (
        localStorage.getItem(dirtyKey(cloud.id)) === 'true' ||
        localStorage.getItem(profileDirtyKey(cloud.id)) === 'true'
      )
        throw new Error(
          'This browser has pending changes for that backend account. Sign into it and sync those changes before merging this local account.',
        );
      const remote = await api<{
        state: LibraryState | null;
        revision: number;
      }>('/me/state');
      const merged = mergeLibraries(remote.state, local, source.id);
      if (!validateBackup(merged))
        throw new Error(
          'The combined wardrobe needs review or exceeds the library limit. Export a backup first.',
        );
      if (
        generation.current !== epoch ||
        profileRef.current.id !== source.id ||
        libraryRef.current !== local
      )
        throw new Error(
          'Your local account changed while connecting. Nothing was merged; please try again.',
        );
      const saved = await api<{ revision: number }>('/me/state', {
        method: 'PUT',
        body: JSON.stringify({
          state: merged,
          expectedRevision: remote.revision,
          expectedAccountId: cloud.id,
        }),
      });
      if (
        generation.current !== epoch ||
        profileRef.current.id !== source.id ||
        libraryRef.current !== local
      )
        throw new Error(
          'A snapshot was merged, but your local account or wardrobe changed while saving. Your latest local copy is untouched; reconnect to merge it too.',
        );
      localStorage.removeItem('wearly-pending-logout');
      localStorage.removeItem(dirtyKey(cloud.id));
      localStorage.removeItem(profileDirtyKey(cloud.id));
      localStorage.removeItem(profileFieldsKey(cloud.id));
      if (cloud.gender !== gender) {
        const updated = await api<{ user: Record<string, unknown> }>(
          `/users/${cloud.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ gender }),
          },
        );
        cloud = serializeProfile(updated.user);
      }
      if (
        generation.current !== epoch ||
        profileRef.current.id !== source.id ||
        libraryRef.current !== local
      )
        throw new Error(
          'Your account changed while saving the gender profile. Reconnect to finish loading your backend wardrobe.',
        );
      await activate(cloud, 'cloud', {
        state: merged,
        revision: saved.revision,
      });
      localStorage.setItem(`wearly-migrated:${source.id}`, cloud.id);
    },
    async signUp(input) {
      let result: { user: Record<string, unknown> };
      try {
        result = await api<{ user: Record<string, unknown> }>('/auth/signup', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      } catch (error) {
        if (error instanceof ApiError && error.status < 500) throw error;
        // A lost response can follow a successful server write. Never invent
        // a local account or claim that the backend definitely created nothing.
        throw new Error(
          'The Wearly backend could not complete signup. Please try again shortly. If your account was already created, sign in instead.',
        );
      }
      localStorage.removeItem('wearly-pending-logout');
      await activate(serializeProfile(result.user), 'cloud');
    },
    async signIn(input) {
      const accounts = JSON.parse(
        localStorage.getItem('wearly-local-accounts') ?? '[]',
      ) as StoredAccount[];
      const local = legacyLocalAllowed
        ? accounts.find(
            (entry) =>
              entry.email.toLowerCase() === input.email.trim().toLowerCase(),
          )
        : undefined;
      if (
        local &&
        !localStorage.getItem(`wearly-migrated:${local.id}`) &&
        local.passwordHash === (await hashPassword(input.password))
      ) {
        const { passwordHash: _hash, ...account } = local;
        await activate(account, 'local');
        return;
      }
      const result = await api<{ user: Record<string, unknown> }>(
        '/auth/signin',
        { method: 'POST', body: JSON.stringify(input) },
      );
      localStorage.removeItem('wearly-pending-logout');
      await activate(serializeProfile(result.user), 'cloud');
    },
    signOut() {
      generation.current++;
      if (mode === 'cloud') {
        localStorage.setItem('wearly-pending-logout', 'true');
        void api('/auth/logout', { method: 'POST' })
          .then(() => localStorage.removeItem('wearly-pending-logout'))
          .catch((error) => {
            if (error instanceof ApiError && error.status === 401)
              localStorage.removeItem('wearly-pending-logout');
          });
      }
      localStorage.removeItem('wearly-web-session');
      localStorage.removeItem('wearly-web-state');
      setAuthenticated(false);
      setCloudReady(false);
      setLibrary(emptyLibrary());
      setProfile(defaultProfile);
    },
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export function useWearly() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useWearly must be used inside AppProvider');
  return context;
}
