import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';

const cache = new Map();
function load(filename) {
  filename = path.resolve(filename);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, {
    filename,
  })(
    (name) => load(path.resolve(path.dirname(filename), `${name}.ts`)),
    module,
    module.exports,
  );
  return module.exports;
}
const { emptyLibrary, validateBackup } = load('lib/library.ts');
const { mergeLibraries } = load('lib/merge-library.ts');
let checks = 0;
const check = (name, value) => {
  assert(value, name);
  checks++;
};
const baseState = () => ({ ...emptyLibrary(), wardrobe: [] });
const item = (id, name, color = 'Blue') => ({
  id,
  name,
  color,
  category: 'top',
  style: 'Classic',
  season: 'All season',
  createdAt: '2026-10-14T10:00:00.000Z',
  imageUri: '/wardrobe/tops-catalog.png',
});
const outfit = (piece, label) => ({
  id: 'shared-look',
  occasion: 'casual',
  moods: ['confident'],
  items: [piece],
  explanation: label,
  createdAt: piece.createdAt,
  status: 'worn',
  saved: true,
});
const makeLibrary = (label, color) => {
  const state = baseState();
  const piece = item('shared-piece', `${label} shirt`, color);
  const look = outfit(piece, label);
  state.wardrobe = [
    piece,
    item(`${label}-only`, `${label} only shirt`),
    item('identical', 'Identical shirt'),
  ];
  state.outfits = [look];
  state.trips = [
    {
      id: 'shared-trip',
      name: label,
      startDate: '2026-10-14',
      endDate: '2026-10-15',
      notes: '',
      packedItemIds: [piece.id],
    },
  ];
  state.plans = [
    {
      id: 'shared-plan',
      date: '2026-10-14',
      time: '09:00',
      title: label,
      occasion: 'casual',
      notes: '',
      outfitId: look.id,
      tripId: 'shared-trip',
    },
  ];
  state.feedback = [
    {
      id: 'shared-feedback',
      outfitId: look.id,
      itemIds: [piece.id],
      occasion: 'casual',
      reason: 'love',
      createdAt: piece.createdAt,
    },
  ];
  state.wearEvents = [
    {
      id: 'shared-wear',
      outfitId: look.id,
      wornAt: piece.createdAt,
      outfit: look,
    },
  ];
  return state;
};
const remote = makeLibrary('backend', 'Blue');
const local = makeLibrary('local', 'Black');
local.settings.reminders = true;
const beforeRemote = JSON.stringify(remote),
  beforeLocal = JSON.stringify(local);
const merged = mergeLibraries(remote, local, 'source');
const localPiece = merged.wardrobe.find(
  (entry) => entry.name === 'local shirt',
);
const localLook = merged.outfits.find((entry) => entry.explanation === 'local');
const localTrip = merged.trips.find((entry) => entry.name === 'local');
const localPlan = merged.plans.find((entry) => entry.title === 'local');
check(
  'Neither source is mutated',
  JSON.stringify(remote) === beforeRemote &&
    JSON.stringify(local) === beforeLocal,
);
check(
  'Both conflicting item versions are preserved',
  localPiece.id !== 'shared-piece' &&
    merged.wardrobe.some(
      (entry) => entry.id === 'shared-piece' && entry.name === 'backend shirt',
    ),
);
check(
  'Identical entries are deduplicated',
  merged.wardrobe.filter((entry) => entry.id === 'identical').length === 1,
);
check(
  'Unique local and backend pieces survive',
  merged.wardrobe.some((entry) => entry.id === 'local-only') &&
    merged.wardrobe.some((entry) => entry.id === 'backend-only'),
);
check(
  'Outfit item references follow local remapping',
  localLook.id !== 'shared-look' && localLook.items[0].id === localPiece.id,
);
check(
  'Packing references follow local remapping',
  localTrip.packedItemIds[0] === localPiece.id,
);
check(
  'Plan outfit and trip references follow local remapping',
  localPlan.outfitId === localLook.id && localPlan.tripId === localTrip.id,
);
check(
  'History snapshots remain local and remapped',
  merged.wearEvents.some(
    (entry) =>
      entry.outfitId === localLook.id &&
      entry.outfit.id === localLook.id &&
      entry.outfit.items[0].id === localPiece.id &&
      entry.outfit.items[0].name === 'local shirt',
  ),
);
check(
  'Feedback references follow local remapping',
  merged.feedback.some(
    (entry) =>
      entry.outfitId === localLook.id && entry.itemIds[0] === localPiece.id,
  ),
);
check(
  'Existing backend reminder settings stay',
  merged.settings.reminders === false,
);
check(
  'Repeated merges are idempotent',
  JSON.stringify(mergeLibraries(merged, local, 'source')) ===
    JSON.stringify(merged),
);
check(
  'Null backend state accepts local library',
  JSON.stringify(mergeLibraries(null, local, 'source')) === beforeLocal,
);
check('Merged backup validates', validateBackup(merged));

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const testApi = 'http://127.0.0.1:4100/api';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
try {
  const setup = await browser.newContext();
  const email = `existing-${Date.now()}@example.com`;
  const localPassword = 'Local-password';
  const backendPassword = 'Backend-password';
  const signup = await setup.request.post(`${testApi}/auth/signup`, {
    data: {
      name: 'Backend Owner',
      email,
      gender: 'nonbinary',
      password: backendPassword,
    },
  });
  assert.equal(signup.status(), 201);
  const cloudId = (await signup.json()).user.id;
  const seeded = await setup.request.put(`${testApi}/me/state`, {
    data: { state: remote, expectedRevision: 0 },
  });
  assert.equal(seeded.status(), 200);
  const profile = {
    id: 'existing-local-source',
    name: 'Local Owner',
    email,
    gender: 'man',
    styles: ['Casual'],
    moods: ['confident'],
  };
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(
    ({ profile, local, hash }) => {
      if (localStorage.getItem('existing-upgrade-fixture')) return;
      localStorage.setItem('existing-upgrade-fixture', 'yes');
      localStorage.setItem('wearly-web-session', JSON.stringify(profile));
      localStorage.setItem('wearly-auth-mode', 'local');
      localStorage.setItem(
        'wearly-local-accounts',
        JSON.stringify([{ ...profile, passwordHash: hash }]),
      );
      localStorage.setItem(
        `wearly-library:${profile.id}`,
        JSON.stringify(local),
      );
    },
    {
      profile,
      local,
      hash: createHash('sha256').update(localPassword).digest('hex'),
    },
  );
  let injectConflict = false;
  await context.route('**/api/backend/**', async (route) => {
    const endpoint = new URL(route.request().url()).pathname.replace(
      '/api/backend',
      '',
    );
    if (
      injectConflict &&
      endpoint === '/me/state' &&
      route.request().method() === 'PUT'
    ) {
      injectConflict = false;
      const current = await (
        await setup.request.get(`${testApi}/me/state`)
      ).json();
      current.state.wardrobe.push(
        item('concurrent-backend-item', 'Concurrent backend shirt'),
      );
      assert.equal(
        (
          await setup.request.put(`${testApi}/me/state`, {
            data: { state: current.state, expectedRevision: current.revision },
          })
        ).status(),
        200,
      );
    }
    await route.fulfill({
      response: await route.fetch({ url: `${testApi}${endpoint}` }),
    });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));
  const serverState = async () =>
    (await (await setup.request.get(`${testApi}/me/state`)).json()).state;
  await page.goto(`${base}/profile`, { waitUntil: 'networkidle' });
  await page
    .getByLabel('Current local password', { exact: true })
    .fill(localPassword);
  await page
    .getByRole('button', { name: 'Connect backend', exact: true })
    .click();
  await page.getByLabel('Backend account password', { exact: true }).waitFor();
  check(
    'Duplicate-email signup offers existing account sign-in',
    await page
      .getByRole('button', { name: 'Sign in and merge wardrobe', exact: true })
      .isVisible(),
  );
  check(
    'Duplicate-email attempt leaves both libraries intact',
    JSON.stringify(await serverState()) === beforeRemote &&
      (await state()).profile.id === profile.id,
  );
  await page
    .getByLabel('Current local password', { exact: true })
    .fill('Incorrect-local');
  await page
    .getByLabel('Backend account password', { exact: true })
    .fill(backendPassword);
  await page
    .getByRole('button', { name: 'Sign in and merge wardrobe', exact: true })
    .click();
  await page
    .getByText('Enter the current password for this local account.', {
      exact: true,
    })
    .waitFor();
  check(
    'Wrong local password cannot migrate',
    (await state()).profile.id === profile.id &&
      JSON.stringify(await serverState()) === beforeRemote,
  );
  await page
    .getByLabel('Current local password', { exact: true })
    .fill(localPassword);
  await page
    .getByLabel('Backend account password', { exact: true })
    .fill('Incorrect-backend');
  await page
    .getByRole('button', { name: 'Sign in and merge wardrobe', exact: true })
    .click();
  await page
    .getByText(/Invalid email or password|incorrect|Invalid credentials/i)
    .waitFor();
  check(
    'Wrong backend password cannot migrate',
    (await state()).profile.id === profile.id &&
      JSON.stringify(await serverState()) === beforeRemote,
  );
  await page
    .getByLabel('Backend account password', { exact: true })
    .fill(backendPassword);
  injectConflict = true;
  await page
    .getByRole('button', { name: 'Sign in and merge wardrobe', exact: true })
    .click();
  await page.getByText(/This wardrobe changed on another device/).waitFor();
  check(
    'Concurrent backend edit rejects stale merge',
    (await serverState()).wardrobe.some(
      (entry) => entry.id === 'concurrent-backend-item',
    ) && (await state()).profile.id === profile.id,
  );
  await page
    .getByRole('button', { name: 'Sign in and merge wardrobe', exact: true })
    .click();
  await page
    .getByText('Private wardrobe · Cloud up to date', { exact: true })
    .waitFor();
  const saved = await state();
  check(
    'Existing account becomes active, not a duplicate account',
    saved.profile.id === cloudId && saved.profile.name === 'Backend Owner',
  );
  check(
    'Migration preserves selected gender instead of old backend default',
    saved.profile.gender === 'man' &&
      (await (await setup.request.get(`${testApi}/auth/me`)).json()).user
        .gender === 'man',
  );
  check(
    'Browser migration preserves all local and backend items',
    saved.wardrobe.some((entry) => entry.name === 'local shirt') &&
      saved.wardrobe.some((entry) => entry.name === 'backend shirt') &&
      saved.wardrobe.some((entry) => entry.id === 'concurrent-backend-item'),
  );
  check(
    'Both wear history versions are retained',
    saved.wearEvents.length === 2,
  );
  check(
    'Server has merged library',
    (await serverState()).wardrobe.length === saved.wardrobe.length,
  );
  check(
    'Original local copy remains recoverable',
    await page.evaluate(async (sourceId) => {
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open('wearly-private-libraries', 1);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const copy = await new Promise((resolve) => {
        const r = db
          .transaction('libraries')
          .objectStore('libraries')
          .get(sourceId);
        r.onsuccess = () => resolve(r.result);
      });
      db.close();
      return copy.wardrobe.some(
        (entry) => entry.id === 'shared-piece' && entry.name === 'local shirt',
      );
    }, profile.id),
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page
    .getByText('Private wardrobe · Cloud up to date', { exact: true })
    .waitFor();
  check(
    'Merged backend session survives reload',
    (await state()).profile.id === cloudId,
  );
  // Simulate matching local/backend passwords to catch the old local-first sign-in trap.
  await page.evaluate((hash) => {
    const accounts = JSON.parse(localStorage.getItem('wearly-local-accounts'));
    accounts[0].passwordHash = hash;
    localStorage.setItem('wearly-local-accounts', JSON.stringify(accounts));
  }, createHash('sha256').update(backendPassword).digest('hex'));
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(backendPassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page
    .getByText('Private wardrobe · Cloud up to date', { exact: true })
    .waitFor();
  check(
    'Migrated account sign-in does not revert to local demo',
    (await state()).profile.id === cloudId,
  );
  const current = await (await setup.request.get(`${testApi}/me/state`)).json();
  const mismatch = await setup.request.put(`${testApi}/me/state`, {
    data: {
      state: remote,
      expectedRevision: current.revision,
      expectedAccountId: 'another-account',
    },
  });
  check(
    'Session account mismatch rejects library writes',
    mismatch.status() === 409 &&
      (await mismatch.json()).error ===
        'Your backend session changed. Sign in again before syncing.',
  );
  check('No browser runtime errors', errors.length === 0);
  console.log(
    `PASS: ${checks} merge, existing-account auth, conflict and recovery assertions.`,
  );
} finally {
  await browser.close();
}
