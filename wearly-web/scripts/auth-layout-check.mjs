import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3201';
await mkdir('artifacts/redesign', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
let checks = 0;
const check = (name, value) => { assert(value, name); checks++; };
let cleanup;
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 1366, height: 768 }, { width: 1280, height: 600 }]) {
    await page.setViewportSize(viewport);
    for (const route of ['/signin', '/signup']) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      const initial = await page.evaluate(() => {
        const panel = document.querySelector('.auth-form-side');
        const visual = document.querySelector('.auth-visual');
        const form = document.querySelector('.auth-form');
        return { documentFits: document.documentElement.scrollHeight <= innerHeight + 1, visualTop: visual.getBoundingClientRect().top, visualHeight: visual.getBoundingClientRect().height, panelHeight: panel.clientHeight, scrollHeight: panel.scrollHeight, overflow: getComputedStyle(panel).overflowY, formTop: form.getBoundingClientRect().top };
      });
      check(`${route} ${viewport.height}: document stays in one viewport`, initial.documentFits);
      check(`${route} ${viewport.height}: left visual fills the viewport`, Math.abs(initial.visualHeight - viewport.height) <= 1 && initial.visualTop === 0);
      check(`${route} ${viewport.height}: form starts onscreen and scrolls only on overflow`, initial.formTop >= 0 && initial.overflow === 'auto');
      if (viewport.height === 1000) check(`${route}: no unnecessary form scrolling on a tall screen`, initial.scrollHeight <= initial.panelHeight + 1);
      await page.locator('.auth-form-side').evaluate(node => { node.scrollTop = node.scrollHeight; });
      check(`${route} ${viewport.height}: scrolling the form leaves left image fixed`, await page.locator('.auth-visual').evaluate(node => node.getBoundingClientRect().top === 0));
      await page.locator('.auth-form-side').evaluate(node => { node.scrollTop = 0; });
      await page.screenshot({ path: `artifacts/redesign/${route.slice(1)}-${viewport.height}.png` });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/signin', '/signup']) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    check(`${route}: mobile has no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.getByRole('button', { name: route === '/signup' ? 'Create my account' : 'Sign in', exact: true }).scrollIntoViewIfNeeded();
    check(`${route}: mobile submit is reachable`, await page.getByRole('button', { name: route === '/signup' ? 'Create my account' : 'Sign in', exact: true }).isVisible());
  }
  if (process.argv.includes('--live-api')) {
    const backendRequire = createRequire(new URL('../../wearly-backend/package.json', import.meta.url));
    backendRequire('dotenv').config({ path: fileURLToPath(new URL('../../wearly-backend/.env', import.meta.url)), quiet: true });
    const { Pool } = backendRequire('pg');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres@127.0.0.1:5432/wearly_dev', connectionTimeoutMillis: 5000 });
    const email = `verification-${randomUUID()}@wearly.test`;
    const password = `Verify-${randomUUID()}`;
    cleanup = async () => {
      await pool.query('DELETE FROM users WHERE email = $1 AND name = $2', [email, 'Wearly UI verification']);
      await pool.end();
    };
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(base + '/signup', { waitUntil: 'networkidle' });
    await page.getByLabel('Full name', { exact: true }).fill('Wearly UI verification');
    await page.getByLabel('Email address', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm password', { exact: true }).fill(password);
    await page.getByRole('button', { name: /Feminine/ }).click();
    await page.locator('.terms-check input').check();
    const signupResponse = page.waitForResponse(response => response.url().endsWith('/auth/signup'));
    await page.getByRole('button', { name: 'Create my account', exact: true }).click();
    check('Live signup returns 201 through the real Next.js proxy', (await signupResponse).status() === 201);
    await page.getByText('Private wardrobe · Cloud up to date', { exact: true }).waitFor();
    check('Live account and library are confirmed by the backend', true);
    await page.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
    check('Real new account starts with an empty wardrobe', await page.locator('.wardrobe-card').count() === 0);
    await page.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
    await page.locator('.wardrobe-card').first().waitFor();
    const importedCount = await page.locator('.wardrobe-card').count();
    check('Real woman signup imports feminine samples without menswear', await page.getByRole('heading', { name: 'Black midi dress', exact: true }).count() === 1 && await page.getByRole('heading', { name: 'Navy polo shirt', exact: true }).count() === 0);
    await page.getByText(/Private wardrobe.*Cloud up to date/).waitFor();
    await page.reload({ waitUntil: 'networkidle' });
    check('Explicit sample import persists for a real account', await page.locator('.wardrobe-card').count() === importedCount);
    await page.goto(base + '/profile', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Log out', exact: true }).click();
    await page.waitForURL('**/signin');
    await page.getByLabel('Email address', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByText('Private wardrobe · Cloud up to date', { exact: true }).waitFor();
    check('Live account can sign back in with its real PostgreSQL credentials', true);
  }
  console.log(`PASS: ${checks} authentication layout and account-flow assertions.`);
} finally {
  await browser.close();
  await cleanup?.();
}
