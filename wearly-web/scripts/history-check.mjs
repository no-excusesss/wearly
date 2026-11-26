import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseURL = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
const checks = {};
const check = (name, passed) => { assert.ok(passed, name); checks[name] = true; };
const session = { id: 'history-check-user', name: 'History Test', email: 'history@wearly.local', gender: 'man', styles: [], moods: [] };
const item = { id: 'history-test-tee', name: 'History test tee', imageUri: '/wardrobe/tops-catalog.png', imagePosition: '0% 0%', imageSize: '300% 300%', category: 'top', color: 'Black', style: 'Classic', season: 'All season', createdAt: '2026-09-01T10:00:00Z' };
const look = (id, occasion, createdAt, extra = {}) => ({ id, occasion, createdAt, items: [item], moods: ['confident'], explanation: 'A test outfit.', status: 'worn', saved: false, ...extra });

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, timezoneId: 'Africa/Lagos' });
  const fixtures = [
    look('o1', 'work', '2026-10-06T08:00:00Z', { saved: true }),
    look('o2', 'casual', '2026-10-04T11:00:00Z'),
    look('o3', 'dinner', '2026-10-02T18:00:00Z', { saved: true }),
    look('real-start-of-day', 'work', '2026-09-01T10:00:00Z', { wornAt: '2026-10-07T23:00:00Z' }),
    look('real-end-of-day', 'work', '2026-09-02T10:00:00Z', { wornAt: '2026-10-08T22:59:59Z', saved: true }),
    look('real-next-day', 'work', '2026-09-03T10:00:00Z', { wornAt: '2026-10-08T23:00:00Z' }),
    look('real-custom', 'custom', '2026-10-05T10:00:00Z', { customOccasion: { name: 'Rooftop launch', details: 'Evening outdoors.' } }),
    look('real-casual', 'casual', '2026-10-04T10:00:00Z'),
    look('real-recommended', 'dinner', '2026-10-08T10:00:00Z', { status: 'recommended', saved: true }),
  ];
  await context.addInitScript(({ profile, outfits, wardrobeItem }) => {
    localStorage.setItem('wearly-web-session', JSON.stringify(profile));
    if (!localStorage.getItem('history-check-initialized')) {
      localStorage.setItem('wearly-web-state', JSON.stringify({ seedVersion: 3, wardrobe: [wardrobeItem], outfits, profile }));
      localStorage.setItem('history-check-initialized', 'true');
    }
  }, { profile: session, outfits: fixtures, wardrobeItem: item });
  const page = await context.newPage();
  const chooseOccasion = async (value) => {
    const labels = { work: 'Work', casual: 'Casual', custom: 'All custom occasions', 'custom:Rooftop launch': 'Rooftop launch' };
    await page.getByRole('button', { name: 'Occasion', exact: true }).click();
    await page.getByRole('listbox', { name: 'Choose occasion' }).getByRole('option', { name: new RegExp(labels[value]) }).click();
  };
  await page.goto(`${baseURL}/history`, { waitUntil: 'networkidle' });
  const rows = page.locator('.timeline-row');
  check('onlyRealWornLooksVisible', await rows.count() === 5);
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));
  check('legacyDemosRemovedFromStorage', restored.outfits.every((outfit) => !['o1', 'o2', 'o3'].includes(outfit.id)));
  check('realAndSavedLooksPreserved', restored.outfits.length === 6 && restored.outfits.find((outfit) => outfit.id === 'real-recommended')?.saved === true && restored.outfits.find((outfit) => outfit.id === 'real-end-of-day')?.saved === true);
  const dates = await rows.locator('time').evaluateAll((elements) => elements.map((element) => element.dateTime));
  check('sortedByWearDateNewestFirst', dates[0] === '2026-10-08T23:00:00.000Z' && dates[1] === '2026-10-08T22:59:59.000Z');
  await page.getByLabel('From date', { exact: true }).fill('2026-10-08');
  await page.getByLabel('To date', { exact: true }).fill('2026-10-08');
  check('inclusiveLocalDateBoundaries', await rows.count() === 2);
  check('totalsFollowFilters', await page.locator('.insight-card').first().locator('strong').innerText() === '2');
  await chooseOccasion('work');
  check('dateAndOccasionCombine', await rows.count() === 2);
  await page.getByRole('button', { name: 'Occasion', exact: true }).click();
  if (process.env.HISTORY_SCREENSHOT) await page.screenshot({ path: process.env.HISTORY_SCREENSHOT, fullPage: true });
  await page.keyboard.press('Escape');
  check('occasionPickerEscapeClosesMenu', await page.getByRole('button', { name: 'Occasion', exact: true }).getAttribute('aria-expanded') === 'false');
  await page.getByRole('button', { name: 'Occasion', exact: true }).press('ArrowDown');
  await page.getByRole('listbox', { name: 'Choose occasion' }).waitFor();
  await page.keyboard.press('Escape');
  check('occasionPickerKeyboardOpensMenu', await page.getByRole('button', { name: 'Occasion', exact: true }).evaluate((element) => element === document.activeElement));
  await page.getByRole('button', { name: 'Occasion', exact: true }).click();
  await page.getByRole('heading', { name: 'Your wardrobe history', exact: true }).click();
  check('occasionPickerOutsideClickClosesMenu', await page.getByRole('button', { name: 'Occasion', exact: true }).getAttribute('aria-expanded') === 'false');
  await chooseOccasion('casual');
  check('filteredEmptyState', await rows.count() === 0 && await page.getByRole('heading', { name: 'No looks match these filters' }).isVisible());
  await page.locator('.history-clear').click();
  check('clearRestoresAllRealLooks', await rows.count() === 5 && await page.getByLabel('From date', { exact: true }).inputValue() === '' && (await page.getByRole('button', { name: 'Occasion', exact: true }).innerText()).includes('All occasions'));
  await page.getByLabel('To date', { exact: true }).fill('2026-10-05');
  check('endDateOnlyAndLegacyDateFallback', await rows.count() === 2);
  await page.locator('.history-clear').click();
  await page.getByLabel('From date', { exact: true }).fill('2026-10-09');
  check('startDateOnly', await rows.count() === 1);
  await page.getByLabel('To date', { exact: true }).fill('2026-10-05');
  check('invalidRangeExplained', await page.locator('#history-date-error').isVisible() && await rows.count() === 0);
  await page.locator('.history-clear').click();
  await chooseOccasion('custom:Rooftop launch');
  check('namedCustomOccasionFilter', await rows.count() === 1 && await rows.first().getByRole('heading', { name: 'Rooftop launch', exact: true }).isVisible());
  await chooseOccasion('custom');
  check('allCustomOccasionsFilter', await rows.count() === 1);
  await page.reload({ waitUntil: 'networkidle' });
  check('demoRemovalSurvivesReload', await rows.count() === 5 && (await page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')).outfits)).length === 6);
  await page.setViewportSize({ width: 390, height: 844 });
  check('mobileFiltersFitScreen', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.getByRole('button', { name: 'Occasion', exact: true }).click();
  check('mobileOccasionPickerOpens', await page.getByRole('listbox', { name: 'Choose occasion' }).isVisible());
  if (process.env.HISTORY_SCREENSHOT) await page.screenshot({ path: process.env.HISTORY_SCREENSHOT.replace(/\.png$/, '-mobile.png'), fullPage: true });
  await page.keyboard.press('Escape');

  const fresh = await browser.newContext({ timezoneId: 'Africa/Lagos' });
  await fresh.addInitScript((profile) => localStorage.setItem('wearly-web-session', JSON.stringify(profile)), session);
  const newPage = await fresh.newPage();
  await newPage.goto(`${baseURL}/history`, { waitUntil: 'networkidle' });
  check('newAccountHasNoDefaultHistory', await newPage.locator('.timeline-row').count() === 0 && await newPage.getByRole('heading', { name: 'Your history starts with your first look' }).isVisible());
  await newPage.getByRole('link', { name: 'Open styling studio' }).click();
  await newPage.goto(`${baseURL}/wardrobe`, { waitUntil: 'networkidle' });
  await newPage.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
  await newPage.goto(baseURL + '/studio', { waitUntil: 'networkidle' });
  await newPage.getByRole('button', { name: 'Style my outfit', exact: true }).click();
  await newPage.getByRole('button', { name: 'Wear this look', exact: true }).click();
  const actualWearDate = await newPage.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')).outfits[0].wornAt);
  check('wearActionRecordsWearTimestamp', Boolean(actualWearDate) && Math.abs(Date.now() - new Date(actualWearDate).getTime()) < 60_000);
  await newPage.goto(`${baseURL}/history`, { waitUntil: 'networkidle' });
  check('realWearActionAppearsInHistory', await newPage.locator('.timeline-row').count() === 1);
  const actualDay = await newPage.evaluate((stamp) => {
    const date = new Date(stamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }, actualWearDate);
  await newPage.getByLabel('From date', { exact: true }).fill(actualDay);
  await newPage.getByLabel('To date', { exact: true }).fill(actualDay);
  check('realWearDateFiltersCorrectly', await newPage.locator('.timeline-row').count() === 1);
  console.log(JSON.stringify(checks, null, 2));
} finally {
  await browser.close();
}
