import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3100';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
let offline = false,
  checks = 0;
const check = (name, value) => {
  assert(value, name);
  checks++;
};
try {
  const context = await browser.newContext();
  await context.route('**/api/backend/**', async (route) => {
    if (offline) {
      await route.abort();
      return;
    }
    try {
      const path = new URL(route.request().url()).pathname.replace(
        '/api/backend',
        '',
      );
      await route.fulfill({
        response: await route.fetch({
          url: `http://127.0.0.1:4100/api${path}`,
        }),
      });
    } catch {
      await route.abort();
    }
  });
  const page = await context.newPage();
  const email = `offline-${Date.now()}@example.com`;
  await page.goto(`${base}/signup`, { waitUntil: 'networkidle' });
  await page.getByLabel('Full name', { exact: true }).fill('Offline Test');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Offline-password');
  await page
    .getByLabel('Confirm password', { exact: true })
    .fill('Offline-password');
  await page.locator('.terms-check input').check();
  await page.getByRole('button', { name: /Masculine/ }).click();
  await page
    .getByRole('button', { name: 'Create my account', exact: true })
    .click();
  await page.waitForURL(`${base}/studio`);
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  check('Production service worker controls the app', true);
  const manifest = await (
    await page.request.get(`${base}/manifest.webmanifest`)
  ).json();
  check(
    'Installable manifest has PNG icons',
    manifest.icons.some(
      (icon) => icon.sizes === '192x192' && icon.type === 'image/png',
    ),
  );
  await page.goto(`${base}/wardrobe`, { waitUntil: 'networkidle' });
  const item = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('wearly-web-state')).wardrobe.find(
      (item) => item.category === 'top',
    ),
  );
  await page
    .getByLabel(`Availability for ${item.name}`, { exact: true })
    .selectOption('wash');
  await page.waitForTimeout(1500);
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  offline = true;
  await context.setOffline(true);
  await page
    .getByLabel(`Availability for ${item.name}`, { exact: true })
    .selectOption('packed');
  await page.waitForTimeout(900);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page
    .getByRole('heading', { name: 'My wardrobe', exact: true })
    .waitFor();
  check(
    'Offline reload restores last unsynced edit',
    (await page
      .getByLabel(`Availability for ${item.name}`, { exact: true })
      .inputValue()) === 'packed',
  );
  check(
    'No authenticated responses in service worker cache',
    await page.evaluate(async () => {
      for (const key of await caches.keys())
        for (const request of await (await caches.open(key)).keys())
          if (new URL(request.url).pathname.startsWith('/api/')) return false;
      return true;
    }),
  );
  offline = false;
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  check('Reconnect flushes queued library', true);
  console.log(`PASS: ${checks} production PWA/offline/sync assertions.`);
} finally {
  await browser.close();
}
