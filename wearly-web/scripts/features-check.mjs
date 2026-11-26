import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
let checks = 0;
const check = (name, value) => {
  assert(value, name);
  checks++;
};
const profile = {
  id: 'feature-test',
  name: 'Feature Test',
  email: 'feature@wearly.local',
  gender: 'man',
  styles: ['Casual'],
  moods: ['confident'],
};
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    timezoneId: 'Africa/Lagos',
  });
  await context.addInitScript((profile) => {
    if (!localStorage.getItem('feature-initialized')) {
      localStorage.setItem('wearly-web-session', JSON.stringify(profile));
      localStorage.setItem('feature-initialized', 'yes');
    }
  }, profile);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/backend/**', (route) => route.abort());
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));
  await page.goto(`${base}/wardrobe`, { waitUntil: 'networkidle' });
  await page
    .getByRole('heading', { name: 'My wardrobe', exact: true })
    .waitFor();
  check(
    'Local mode explicitly labelled',
    await page
      .getByText('Local demo · Stored on this browser, not in the cloud')
      .isVisible(),
  );
  await page.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
  const item = (await state()).wardrobe.find(
    (item) =>
      item.category === 'top' &&
      (!item.audience || item.audience.includes('man')),
  );
  await page
    .getByLabel(`Availability for ${item.name}`, { exact: true })
    .selectOption('wash');
  check(
    'Laundry status stored',
    (await state()).wardrobe.find((entry) => entry.id === item.id)
      .availability === 'wash',
  );
  await page.reload({ waitUntil: 'networkidle' });
  check(
    'Laundry survives reload',
    (await page
      .getByLabel(`Availability for ${item.name}`, { exact: true })
      .inputValue()) === 'wash',
  );
  await page.getByRole('button', { name: 'Bulk upload', exact: true }).click();
  const buffer = await readFile(
    fileURLToPath(
      new URL(
        '../public/wardrobe/sneakers/nike-air-force-1-low.png',
        import.meta.url,
      ),
    ),
  );
  const file = {
    name: 'my-white-training-shoes.png',
    mimeType: 'image/png',
    buffer,
  };
  await page.locator('.bulk-file-picker input').setInputFiles([file, file]);
  await page.getByText(/2 photos ready/).waitFor();
  check(
    'Bulk duplicate detected',
    (await page.getByText('Possible duplicate · include anyway').count()) === 1,
  );
  await page.getByRole('button', { name: 'Add 1 pieces', exact: true }).click();
  check(
    'Bulk saves one selected piece',
    (await state()).wardrobe.some(
      (entry) => entry.name === 'my white training shoes' && !entry.isDefault,
    ),
  );
  await page.goto(base + '/studio', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Occasion', exact: true }).click();
  await page.getByRole('option').filter({ hasText: 'Casual' }).click();
  await page.route('https://geocoding-api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: {
        results: [
          { name: 'Lagos', country_code: 'NG', latitude: 6.5, longitude: 3.3 },
        ],
      },
    }),
  );
  await page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: {
        current: {
          temperature_2m: 32,
          precipitation: 0,
          relative_humidity_2m: 70,
        },
      },
    }),
  );
  await page.locator('.studio-options > summary').click();
  await page.getByText('Weather-aware styling', { exact: false }).click();
  await page.getByLabel('Weather city', { exact: true }).fill('Lagos');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByText('Lagos, NG · 32°C · Dry').waitFor();
  check('Weather city flow applies current conditions', true);
  await page
    .getByRole('button', { name: 'Your outfit', exact: true })
    .click();
  check(
    'Actual outfit board is available',
    (await page.locator('.stage-outfit figure').count()) >= 3,
  );
  await page
    .getByRole('button', { name: 'Style my outfit', exact: true })
    .click();
  await page.locator('#styled-result').waitFor();
  const result = page.locator('#styled-result');
  check(
    'All suggested pieces displayed',
    (await result.locator('.result-image').count()) ===
      (await state()).outfits[0].items.length,
  );
  await result.getByRole('button', { name: 'Love this', exact: true }).click();
  check('Feedback stored', (await state()).feedback[0].reason === 'love');
  await result.getByRole('button', { name: 'Save look', exact: true }).click();
  await result
    .getByRole('button', { name: 'Wear this look', exact: true })
    .click();
  await result.getByRole('button', { name: 'Wear again', exact: true }).click();
  check(
    'Repeat wear creates separate events',
    (await state()).wearEvents.length === 2,
  );
  const before = (await state()).outfits[0];
  await result
    .getByRole('button', { name: 'Swap piece', exact: true })
    .first()
    .click();
  check(
    'Swap opens category picker without changing the look',
    (await page.getByRole('dialog', { name: /^Swap / }).isVisible()) &&
      (await state()).outfits[0].id === before.id,
  );
  await page
    .getByRole('button', { name: 'Close swap picker', exact: true })
    .click();
  await page.goto(`${base}/history`, { waitUntil: 'networkidle' });
  check(
    'History displays both wear events',
    (await page.locator('.timeline-row').count()) === 2,
  );
  await page.goto(`${base}/planner`, { waitUntil: 'networkidle' });
  await page
    .getByRole('heading', { name: 'Schedule a look', exact: true })
    .waitFor();
  await page.getByLabel('What’s on?', { exact: true }).fill('Design meeting');
  await page.getByLabel('Your outfit', { exact: true }).selectOption(before.id);
  await page
    .getByRole('button', { name: 'Schedule outfit', exact: true })
    .click();
  check(
    'Calendar plan saved',
    (await state()).plans.some((plan) => plan.title === 'Design meeting'),
  );
  await page.getByLabel('Trip name', { exact: true }).fill('Abuja weekend');
  await page.getByRole('button', { name: 'Create trip', exact: true }).click();
  check(
    'Trip and capsule plans saved',
    (await state()).trips.length === 1 &&
      (await state()).plans.some((plan) => plan.tripId),
  );
  const pack = page.locator('.packing-item input').first();
  await pack.check();
  check(
    'Packing check stored',
    (await state()).trips[0].packedItemIds.length === 1,
  );
  await page.screenshot({
    path: 'artifacts/planner-desktop.png',
    fullPage: true,
  });
  await page.goto(`${base}/insights`, { waitUntil: 'networkidle' });
  check(
    'Insights use actual repeated events',
    (await page
      .locator('.insight-card')
      .first()
      .locator('strong')
      .innerText()) === '2',
  );
  await page.screenshot({
    path: 'artifacts/insights-desktop.png',
    fullPage: true,
  });
  await page.goto(`${base}/profile`, { waitUntil: 'networkidle' });
  await page
    .getByRole('button', { name: 'Edit personal details', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByLabel('Name', { exact: true })
    .fill('Updated Feature');
  await page.getByRole('button', { name: 'Save details', exact: true }).click();
  check(
    'Personal details edit works',
    (await state()).profile.name === 'Updated Feature',
  );
  await page.keyboard.press('Escape');
  await page
    .locator('.settings-list')
    .getByRole('button', { name: 'Notifications', exact: true })
    .click();
  await page.getByLabel('Show outfit reminders while Wearly is open').check();
  check('Reminder setting saved', (await state()).settings.reminders === true);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/planner', '/insights', '/wardrobe', '/profile', '/studio']) {
    await page.goto(`${base}${route}`, { waitUntil: 'networkidle' });
    check(
      `No horizontal overflow at mobile ${route}`,
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await page.screenshot({
    path: 'artifacts/studio-features-mobile.png',
    fullPage: true,
  });
  check('No application runtime errors', errors.length === 0);
  console.log(`PASS: ${checks} feature-flow assertions.`, errors);
} finally {
  await browser.close();
}
