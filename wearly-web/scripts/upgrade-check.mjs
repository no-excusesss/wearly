import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
const profile = {
  id: 'local-upgrade',
  name: 'Local Upgrade',
  email: `upgrade-${Date.now()}@example.com`,
  gender: 'man',
  styles: ['Minimal'],
  moods: ['comfortable'],
};
const password = 'Upgrade-password';
try {
  const context = await browser.newContext();
  await context.addInitScript(
    ({ profile, hash }) => {
      if (localStorage.getItem('upgrade-fixture')) return;
      localStorage.setItem('upgrade-fixture', '1');
      localStorage.setItem('wearly-web-session', JSON.stringify(profile));
      localStorage.setItem('wearly-auth-mode', 'local');
      localStorage.setItem(
        'wearly-local-accounts',
        JSON.stringify([{ ...profile, passwordHash: hash }]),
      );
      localStorage.setItem(
        'wearly-web-state',
        JSON.stringify({
          profile,
          seedVersion: 3,
          sneakerCatalogVersion: 1,
          sneakerColourVersion: 1,
          wardrobe: [
            {
              id: 'my-local-shirt',
              name: 'My local shirt',
              category: 'top',
              color: 'White',
              style: 'Minimal',
              season: 'All season',
              createdAt: new Date().toISOString(),
              imageUri: '/wardrobe/tops-catalog.png',
            },
          ],
          outfits: [],
        }),
      );
    },
    { profile, hash: createHash('sha256').update(password).digest('hex') },
  );
  await context.route('**/api/backend/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      '/api/backend',
      '',
    );
    await route.fulfill({
      response: await route.fetch({ url: `http://127.0.0.1:4100/api${path}` }),
    });
  });
  const page = await context.newPage();
  await page.goto(`${base}/profile`, { waitUntil: 'networkidle' });
  await page
    .getByLabel('Current local password', { exact: true })
    .fill(password);
  await page
    .getByRole('button', { name: 'Connect backend', exact: true })
    .click();
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  const saved = await page.evaluate(async () => ({
    mode: localStorage.getItem('wearly-auth-mode'),
    profile: JSON.parse(localStorage.getItem('wearly-web-session')),
    remote: await (await fetch('/api/backend/me/state')).json(),
  }));
  assert.equal(saved.mode, 'cloud');
  assert.notEqual(saved.profile.id, profile.id);
  assert(
    saved.remote.state.wardrobe.some((item) => item.id === 'my-local-shirt'),
  );
  assert(saved.profile.styles.includes('Minimal'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  assert(
    (
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem('wearly-web-state')),
      )
    ).wardrobe.some((item) => item.id === 'my-local-shirt'),
  );
  console.log('PASS: 5 local-to-cloud migration and reload assertions.');
} finally {
  await browser.close();
}
