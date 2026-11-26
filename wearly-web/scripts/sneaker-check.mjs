import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
const checks = {};
const check = (name, condition) => { assert.ok(condition, name); checks[name] = true; };
const profile = { id: 'sneaker-test-user', name: 'Sneaker Test', email: 'sneakers@wearly.local', gender: 'man', styles: [], moods: [] };
const item = (id, name, category = 'shoes') => ({ id, name, category, imageUri: '/wardrobe/shoes-catalog.png', imagePosition: '50% 50%', imageSize: '300% 300%', color: 'White', style: 'Personal', season: 'All season', createdAt: '2026-10-01T10:00:00.000Z' });
const jordan1 = item('my-jordan-1', 'Air Jordan 1 Mid');
const jordan4 = item('my-jordan-4', 'Air Jordan 4 Retro');
const untouched = item('my-personal-top', 'My personal tee', 'top');
const namedTop = item('my-jordan-top', 'Air Jordan 1 Mid graphic tee', 'top');
const outfit = { id: 'my-saved-look', occasion: 'casual', moods: ['confident'], items: [jordan1, jordan4, untouched], explanation: 'My own look.', createdAt: '2026-10-02T10:00:00.000Z', wornAt: '2026-10-03T11:00:00.000Z', status: 'worn', saved: true };
const readState = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));

async function openFixture(state) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
  await context.addInitScript(({ state, profile }) => {
    if (!localStorage.getItem('sneaker-test-initialized')) {
      if (state) localStorage.setItem('wearly-web-state', JSON.stringify(state));
      localStorage.setItem('wearly-web-session', JSON.stringify(profile));
      localStorage.setItem('sneaker-test-initialized', 'true');
    }
  }, { state, profile });
  const page = await context.newPage();
  await page.goto(`${baseURL}/wardrobe`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'My wardrobe' }).waitFor();
  return { context, page };
}

try {
  const { context, page } = await openFixture({ seedVersion: 3, wardrobe: [jordan1, jordan4, untouched, namedTop], outfits: [outfit], profile });
  const restored = await readState(page);
  check('existingSneakersKeepTheirIDsWithoutDuplicates', restored.wardrobe.length === 4 && restored.wardrobe.filter((entry) => entry.name === jordan1.name).length === 1 && restored.wardrobe.filter((entry) => entry.name === jordan4.name).length === 1);
  for (const [original, slug] of [[jordan1, 'air-jordan-1-mid'], [jordan4, 'air-jordan-4-retro']]) {
    const updated = restored.wardrobe.find((entry) => entry.id === original.id);
    check(`${slug}PhotoReplaced`, updated.imageUri === `/wardrobe/sneakers/${slug}.png` && !updated.imagePosition && !updated.imageSize);
    check(`${slug}MetadataPreserved`, ['name', 'style', 'season', 'createdAt', 'category'].every((field) => updated[field] === original[field]) && !updated.isDefault);
    check(`${slug}ColourMatchesPhoto`, updated.color === (slug === 'air-jordan-1-mid' ? 'Black / White / Red' : 'White / Grey / Black'));
  }
  check('unrelatedItemsAndNonShoeNamesUnchanged', JSON.stringify(restored.wardrobe.find((entry) => entry.id === untouched.id)) === JSON.stringify(untouched) && JSON.stringify(restored.wardrobe.find((entry) => entry.id === namedTop.id)) === JSON.stringify(namedTop));
  check('previouslyRemovedDefaultsNotRestored', !restored.wardrobe.some((entry) => entry.id === 'default-top-black-round-neck'));
  check('savedAndHistoryPhotosRefreshed', restored.outfits[0].items[0].imageUri === '/wardrobe/sneakers/air-jordan-1-mid.png' && restored.outfits[0].items[1].imageUri === '/wardrobe/sneakers/air-jordan-4-retro.png');
  check('savedHistoryMetadataPreserved', ['id', 'status', 'saved', 'wornAt', 'createdAt', 'explanation'].every((field) => restored.outfits[0][field] === outfit[field]));
  await page.getByRole('button', { name: 'Shoes', exact: true }).click();
  check('onlyOwnedSneakerCardsVisible', await page.locator('.wardrobe-card').count() === 2);
  await page.waitForFunction(() => [...document.querySelectorAll('.wardrobe-card img')].every((image) => image.complete && image.naturalWidth > 0));
  check('allGeneratedImagesLoad', await page.locator('.wardrobe-card img').count() === 2);
  check('sneakerPhotosFitWithoutCropping', await page.locator('.wardrobe-card img').evaluateAll((images) => images.every((image) => getComputedStyle(image).objectFit === 'contain')));
  await page.screenshot({ path: 'artifacts/sneaker-wardrobe.png', fullPage: true });
  await page.reload({ waitUntil: 'networkidle' });
  check('migrationIsIdempotent', JSON.stringify((await readState(page)).wardrobe) === JSON.stringify(restored.wardrobe));
  // Use the actual delete control: migration must not re-add a deleted sneaker.
  await page.getByRole('button', { name: 'Options for Air Jordan 1 Mid', exact: true }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('heading', { name: 'Air Jordan 1 Mid', exact: true }).waitFor({ state: 'hidden' });
  await page.reload({ waitUntil: 'networkidle' });
  check('deletedSneakersStayDeleted', !(await readState(page)).wardrobe.some((entry) => entry.name === 'Air Jordan 1 Mid'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Shoes', exact: true }).click();
  check('mobileSneakerLayoutFits', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.screenshot({ path: 'artifacts/sneaker-wardrobe-mobile.png', fullPage: true });
  await context.close();

  const fresh = await openFixture(null);
  check('newAccountsStartEmpty', (await readState(fresh.page)).wardrobe.length === 0);
  await fresh.page.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
  const freshState = await readState(fresh.page);
  check('explicitSampleImportAddsSixSneakers', freshState.wardrobe.filter((entry) => entry.imageUri.startsWith('/wardrobe/sneakers/')).length === 6);
  check('maleGenderFilteringPreserved', await fresh.page.locator('.wardrobe-card').count() === 43 && !await fresh.page.getByRole('heading', { name: 'Black midi dress', exact: true }).isVisible());
  await fresh.context.close();

  const aliases = [item('own-j3', 'Jordan 3'), item('own-sb', 'Nike low SB'), item('own-af1', 'Airforce 1')];
  const legacy = await openFixture({ seedVersion: 2, wardrobe: [jordan1, jordan4, ...aliases], outfits: [] });
  const legacyState = await readState(legacy.page);
  check('oldSeedMigrationAvoidsDuplicateSneakers', legacyState.wardrobe.filter((entry) => entry.category === 'shoes').length === 5 && aliases.every((original) => legacyState.wardrobe.some((entry) => entry.id === original.id)));
  check('existingUnrequestedSneakerPhotosPreserved', aliases.every((original) => legacyState.wardrobe.find((entry) => entry.id === original.id)?.imageUri === original.imageUri));
  await legacy.context.close();
  console.log(JSON.stringify(checks, null, 2));
} finally {
  await browser.close();
}
