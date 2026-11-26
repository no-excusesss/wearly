import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const testAPI = 'http://127.0.0.1:4100/api';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
let checks = 0;
const check = (name, value) => {
  assert(value, name);
  checks++;
};
const backendError = 'The Wearly backend could not complete signup.';
const legacy = {
  id: 'legacy-preserved',
  name: 'Legacy',
  email: 'legacy@wearly.local',
  gender: 'man',
  styles: [],
  moods: [],
  passwordHash: 'test-only-hash',
};
try {
  for (const failure of [
    'network',
    'server',
    'non-json',
    'timeout',
    'duplicate',
    'rate-limit',
  ]) {
    const context = await browser.newContext();
    await context.addInitScript((legacy) => {
      if (!localStorage.getItem('signup-fixture')) {
        localStorage.setItem('signup-fixture', 'yes');
        localStorage.setItem('wearly-local-accounts', JSON.stringify([legacy]));
      }
    }, legacy);
    let failing = true;
    await context.route('**/api/backend/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname.replace(
        '/api/backend',
        '',
      );
      if (pathname === '/auth/signup' && failing) {
        if (failure === 'network') return route.abort('connectionrefused');
        if (failure === 'server')
          return route.fulfill({
            status: 500,
            json: { error: 'Internal server error' },
          });
        if (failure === 'non-json')
          return route.fulfill({
            status: 503,
            contentType: 'text/plain',
            body: 'Unavailable',
          });
        if (failure === 'duplicate')
          return route.fulfill({
            status: 409,
            json: { error: 'An account already exists for this email.' },
          });
        if (failure === 'rate-limit')
          return route.fulfill({
            status: 429,
            json: { error: 'Too many attempts. Try again later.' },
          });
        if (failure === 'timeout') {
          await new Promise((resolve) => setTimeout(resolve, 13000));
          return route.abort('timedout').catch(() => {});
        }
      }
      await route.fulfill({
        response: await route.fetch({ url: `${testAPI}${pathname}` }),
      });
    });
    const page = await context.newPage();
    await page.goto(`${base}/signup`, { waitUntil: 'networkidle' });
    await page.getByLabel('Full name', { exact: true }).fill('Backend Signup');
    await page
      .getByLabel('Email address', { exact: true })
      .fill(`signup-${failure}-${Date.now()}@example.com`);
    await page
      .getByLabel('Password', { exact: true })
      .fill('Signup-test-password');
    await page
      .getByLabel('Confirm password', { exact: true })
      .fill('Signup-test-password');
    await page.getByRole('button', { name: /Masculine/ }).click();
    await page.locator('.terms-check input').check();
    await page
      .getByRole('button', { name: 'Create my account', exact: true })
      .click();
    const expected =
      failure === 'duplicate'
        ? 'An account already exists for this email.'
        : failure === 'rate-limit'
          ? 'Too many attempts. Try again later.'
          : backendError;
    await page.getByRole('alert').filter({ hasText: expected }).waitFor();
    check(
      `${failure}: error shown without signing in`,
      new URL(page.url()).pathname === '/signup' &&
        (await page.evaluate(
          () =>
            localStorage.getItem('wearly-web-session') === null &&
            localStorage.getItem('wearly-auth-mode') !== 'local',
        )),
    );
    check(
      `${failure}: no new local account, old account unchanged`,
      await page.evaluate(
        (legacy) =>
          localStorage.getItem('wearly-local-accounts') ===
          JSON.stringify([legacy]),
        legacy,
      ),
    );
    check(
      `${failure}: signup remains retryable`,
      await page
        .getByRole('button', { name: 'Create my account', exact: true })
        .isEnabled(),
    );
    if (failure === 'network') {
      failing = false;
      await page
        .getByRole('button', { name: 'Create my account', exact: true })
        .click();
      await page
        .getByText('Private wardrobe · Cloud up to date', { exact: true })
        .waitFor();
      check(
        'Retry after backend recovery creates a cloud account',
        await page.evaluate(
          () => localStorage.getItem('wearly-auth-mode') === 'cloud',
        ),
      );
      check(
        'Successful signup has an HttpOnly backend session',
        (await context.cookies()).some(
          (cookie) => cookie.name === 'wearly_session' && cookie.httpOnly,
        ),
      );
      check(
        'Successful retry does not save new credentials locally',
        await page.evaluate(
          (legacy) =>
            localStorage.getItem('wearly-local-accounts') ===
            JSON.stringify([legacy]),
          legacy,
        ),
      );
      await page.reload({ waitUntil: 'networkidle' });
      await page
        .getByText('Private wardrobe · Cloud up to date', { exact: true })
        .waitFor();
      check('New backend account survives reload', true);
    }
    await context.close();
  }
  console.log(
    `PASS: ${checks} backend-only signup, outage, validation and recovery assertions.`,
  );
} finally {
  await browser.close();
}
