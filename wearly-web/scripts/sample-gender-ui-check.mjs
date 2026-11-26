import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3201';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
let checks = 0;
let mixedLibrary;
function check(name, value) { assert(value, name); checks++; }
try {
  for (const gender of ['woman', 'man', 'nonbinary']) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await context.addInitScript(gender => {
      localStorage.setItem('wearly-web-session', JSON.stringify({ id: `sample-${gender}`, name: 'Sample check', gender, email: 'sample@wearly.local', moods: ['confident'], styles: [] }));
    }, gender);
    await context.route('**/api/backend/**', r => r.abort());
    const page = await context.newPage();
    await page.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
    check(`${gender}: starts empty`, await page.locator('.wardrobe-card').count() === 0);
    await page.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
    await page.locator('.wardrobe-card').first().waitFor();
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));
    if (gender === 'nonbinary') mixedLibrary = state;
    if (gender === 'woman') {
      check('Woman import excludes menswear from stored library', !state.wardrobe.some(item => /polo|chinos|charcoal tailored blazer|derby|Oxford|black leather loafers/i.test(item.name)));
      check('Woman import contains feminine clothes', await page.getByRole('heading', { name: 'Black midi dress', exact: true }).count() === 1 && await page.getByRole('heading', { name: 'Cream knit cardigan', exact: true }).count() === 1);
    } else if (gender === 'man') {
      check('Man import excludes feminine samples', !state.wardrobe.some(item => item.category === 'dress' || /pumps|heeled|cream knit cardigan/i.test(item.name)));
      check('Man import contains masculine clothes', await page.getByRole('heading', { name: 'Navy polo shirt', exact: true }).count() === 1);
    } else {
      check('Mixed profile contains both sample collections', state.wardrobe.some(i => i.category === 'dress') && state.wardrobe.some(i => i.name === 'Navy polo shirt'));
    }
    const count = await page.locator('.wardrobe-card').count();
    await page.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
    check(`${gender}: repeat import has no duplicates`, await page.locator('.wardrobe-card').count() === count);
    await page.reload({ waitUntil: 'networkidle' });
    check(`${gender}: correct samples survive reload`, await page.locator('.wardrobe-card').count() === count);
    await page.goto(base + '/studio', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Style my outfit', exact: true }).click();
    await page.locator('#styled-result').waitFor();
    if (gender === 'woman') check('Woman recommendations exclude masculine samples', !/polo|chinos|charcoal tailored blazer|Oxford|derby|black leather loafers/i.test(await page.locator('#styled-result').innerText()));
    await context.close();
  }
  const old = await browser.newContext();
  const maleSample = mixedLibrary.wardrobe.find(item => item.name === 'Navy polo shirt');
  const personal = { ...maleSample, id: 'my-personal-shirt', name: 'My personal polo', isDefault: false };
  const remapped = { ...maleSample, id: `local-owner-${maleSample.id}-1`, audience: ['woman', 'man', 'nonbinary'] };
  await old.addInitScript(({ state, personal, remapped }) => {
    localStorage.setItem('wearly-web-session', JSON.stringify({ id: 'old-import', name: 'Old imports', gender: 'woman', email: 'old@wearly.local', styles: [], moods: [] }));
    if (!localStorage.getItem('legacy-fixture')) {
      localStorage.setItem('wearly-library:old-import', JSON.stringify({ ...state, wardrobe: [...state.wardrobe, personal, remapped] }));
      localStorage.setItem('legacy-fixture', 'yes');
    }
  }, { state: mixedLibrary, personal, remapped });
  await old.route('**/api/backend/**', r => r.abort());
  const oldPage = await old.newPage();
  await oldPage.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
  check('Previously imported and merged masculine samples are hidden for woman', await oldPage.getByRole('heading', { name: 'Navy polo shirt', exact: true }).count() === 0);
  check('Personal uploads remain visible despite masculine sample metadata', await oldPage.getByRole('heading', { name: 'My personal polo', exact: true }).count() === 1);
  check('Existing feminine samples remain available', await oldPage.getByRole('heading', { name: 'Black midi dress', exact: true }).count() === 1);
  await old.close();
  console.log(`PASS: ${checks} gender-specific sample import, persistence and recommendation assertions.`);
} finally { await browser.close(); }
