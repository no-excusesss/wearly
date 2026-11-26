import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const testAPI = process.env.TEST_API_URL ?? 'http://127.0.0.1:4100/api';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
let checks = 0;
const check = (name, value) => {
  assert(value, name);
  checks++;
};
async function proxy(context) {
  await context.route('**/api/backend/**', async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({
      url: `${testAPI}${url.pathname.replace('/api/backend', '')}${url.search}`,
    });
    await route.fulfill({ response });
  });
}
const state = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));
const profile = {
  name: 'Cloud Test',
  email: `cloud-${Date.now()}@example.com`,
  password: 'Cloud-test-password',
  gender: 'man',
};
try {
  const a = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await proxy(a);
  const page = await a.newPage();
  page.on('pageerror', (error) =>
    console.log('Runtime diagnostic:', error.message),
  );
  page.on('console', (message) => {
    if (message.type() === 'error')
      console.log('Browser diagnostic:', message.text());
  });
  await page.goto(`${base}/signup`, { waitUntil: 'networkidle' });
  await page.getByLabel('Full name', { exact: true }).fill(profile.name);
  await page.getByLabel('Email address', { exact: true }).fill(profile.email);
  await page.getByLabel('Password', { exact: true }).fill(profile.password);
  await page
    .getByLabel('Confirm password', { exact: true })
    .fill(profile.password);
  await page.locator('.terms-check input').check();
  await page.getByRole('button', { name: /Masculine/ }).click();
  await page
    .getByRole('button', { name: 'Create my account', exact: true })
    .click();
  await page.waitForURL(`${base}/studio`);
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  check(
    'Cloud account uses HttpOnly session',
    (await a.cookies()).some(
      (cookie) => cookie.name === 'wearly_session' && cookie.httpOnly,
    ),
  );
  check(
    'Cloud password not stored in browser',
    await page.evaluate(
      () => localStorage.getItem('wearly-local-accounts') === null,
    ),
  );
  await page.goto(`${base}/profile`, { waitUntil: 'networkidle' });
  const profileSpacing = () =>
    page.evaluate(() => {
      const card = document
        .querySelector('.profile-hero')
        .getBoundingClientRect();
      const shortcuts = document
        .querySelector('.profile-shortcuts')
        .getBoundingClientRect();
      return {
        gap: shortcuts.top - card.bottom,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
      };
    });
  check(
    'Profile shortcuts clear the card on desktop',
    (await profileSpacing()).gap >= 16,
  );
  await page.screenshot({
    path: 'artifacts/profile-spacing-desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileSpacing = await profileSpacing();
  check(
    'Profile shortcuts clear the card on mobile without overflow',
    mobileSpacing.gap >= 16 && !mobileSpacing.overflow,
  );
  await page.screenshot({
    path: 'artifacts/profile-spacing-mobile.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${base}/wardrobe`, { waitUntil: 'networkidle' });
  const item = (await state(page)).wardrobe.find(
    (entry) => entry.category === 'top',
  );
  await page
    .getByLabel(`Availability for ${item.name}`, { exact: true })
    .selectOption('wash');
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  await page.waitForTimeout(1000);
  const b = await browser.newContext();
  await proxy(b);
  const second = await b.newPage();
  await second.goto(`${base}/signin`, { waitUntil: 'networkidle' });
  await second.getByLabel('Email address', { exact: true }).fill(profile.email);
  await second.getByLabel('Password', { exact: true }).fill(profile.password);
  await second.getByRole('button', { name: 'Sign in', exact: true }).click();
  await second.waitForURL(`${base}/studio`);
  await second.goto(`${base}/wardrobe`, { waitUntil: 'networkidle' });
  check(
    'Second device receives cloud item changes',
    (await second
      .getByLabel(`Availability for ${item.name}`, { exact: true })
      .inputValue()) === 'wash',
  );
  await second
    .getByLabel(`Availability for ${item.name}`, { exact: true })
    .selectOption('packed');
  await second.waitForTimeout(1400);
  await second.getByText('Private wardrobe · Cloud up to date').waitFor();
  await page
    .getByLabel(`Availability for ${item.name}`, { exact: true })
    .selectOption('unavailable');
  await page
    .getByText(/Another device changed|changed on another device/)
    .waitFor();
  check(
    'Concurrent changes surface conflict',
    await page
      .getByRole('button', { name: 'Load cloud copy', exact: true })
      .isVisible(),
  );
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('button', { name: 'Load cloud copy', exact: true })
    .click();
  await page.getByText('Private wardrobe · Cloud up to date').waitFor();
  check(
    'Explicit resolution loads remote copy',
    (await page
      .getByLabel(`Availability for ${item.name}`, { exact: true })
      .inputValue()) === 'packed',
  );
  const c = await browser.newContext();
  await proxy(c);
  const other = await c.newPage();
  await other.goto(`${base}/signup`, { waitUntil: 'networkidle' });
  await other.getByLabel('Full name', { exact: true }).fill('Separate User');
  await other
    .getByLabel('Email address', { exact: true })
    .fill(`other-${Date.now()}@example.com`);
  await other.getByLabel('Password', { exact: true }).fill(profile.password);
  await other
    .getByLabel('Confirm password', { exact: true })
    .fill(profile.password);
  await other.locator('.terms-check input').check();
  await other.getByRole('button', { name: /Masculine/ }).click();
  await other
    .getByRole('button', { name: 'Create my account', exact: true })
    .click();
  await other.waitForURL(`${base}/studio`);
  await other.goto(`${base}/wardrobe`, { waitUntil: 'networkidle' });
  check(
    'Other account cannot see changed wardrobe',
    (await other
      .getByLabel(`Availability for ${item.name}`, { exact: true })
      .inputValue()) === 'clean',
  );
  // Recovery UI invalidates the active cached session and permits a fresh sign-in.
  await page.goto(`${base}/forgot-password`, { waitUntil: 'networkidle' });
  await page.getByLabel('Email address', { exact: true }).fill(profile.email);
  await page
    .getByRole('button', { name: 'Request reset link', exact: true })
    .click();
  await page
    .getByRole('link', { name: 'Open your test reset link', exact: true })
    .click();
  await page
    .getByLabel('New password', { exact: true })
    .fill('Recovered-password');
  await page
    .getByLabel('Confirm password', { exact: true })
    .fill('Recovered-password');
  await page
    .getByRole('button', { name: 'Reset password', exact: true })
    .click();
  await page
    .getByText('Your password was updated. Sign in with your new password.')
    .waitFor();
  await page
    .getByRole('link', { name: 'Back to sign in', exact: true })
    .click();
  await page.getByLabel('Email address', { exact: true }).fill(profile.email);
  await page.getByLabel('Password', { exact: true }).fill('Recovered-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(`${base}/studio`);
  check('Recovery UI and new-password sign-in work', true);
  console.log(
    `PASS: ${checks} browser cloud-session, account isolation and two-device conflict assertions (test API).`,
  );
} catch (error) {
  for (const context of browser.contexts())
    for (const page of context.pages())
      console.log(
        'Cloud diagnostic:',
        page.url(),
        (await page.locator('body').innerText()).slice(0, 1600),
      );
  throw error;
} finally {
  await browser.close();
}
