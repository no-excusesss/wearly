import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3201';
await mkdir('artifacts/redesign', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
const profile = { id: 'redesign-check', name: 'Jordan Ellis', email: 'design@wearly.local', gender: 'man', styles: ['Casual'], moods: ['confident'] };
let checks = 0;
const check = (label, value) => { assert(value, label); checks++; };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
  await context.addInitScript(profile => {
    if (!localStorage.getItem('redesign-initialized')) {
      localStorage.setItem('wearly-web-session', JSON.stringify(profile));
      localStorage.setItem('redesign-initialized', 'yes');
    }
  }, profile);
  await context.route('**/api/backend/**', route => route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
  await page.goto(base + '/studio', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Same wardrobe. New energy.' }).waitFor();
  check('Actual wardrobe is the default preview', await page.getByRole('button', { name: 'Your outfit', exact: true }).getAttribute('aria-pressed') === 'true');
  check('Default outfit contains at least three pieces', await page.locator('.stage-garment').count() >= 3);
  await page.screenshot({ path: 'artifacts/redesign/studio-desktop.png', fullPage: true });
  console.log('GRAPHICS:', await page.locator('.style-stage').getAttribute('class'));
  await page.getByRole('button', { name: 'Depth on' }).click();
  check('Depth off retains all garments', await page.locator('.stage-garment').count() >= 3 && await page.locator('.stage-canvas').count() === 0);
  await page.getByRole('button', { name: 'Occasion inspiration', exact: true }).click();
  check('Inspiration is explicitly labelled', await page.getByText('Occasion inspiration · not virtual try-on', { exact: true }).isVisible());
  await page.getByRole('button', { name: 'Your outfit', exact: true }).click();
  await page.getByRole('button', { name: 'Next occasion' }).click();
  await page.getByRole('button', { name: 'Style my outfit', exact: true }).click();
  await page.locator('#styled-result').waitFor();
  check('Generated result receives keyboard focus', await page.locator('#styled-result').evaluate(node => node === document.activeElement));
  await page.locator('#styled-result').getByRole('button', { name: 'Save look', exact: true }).click();
  const planLink = page.locator('#styled-result').getByRole('link', { name: 'Plan this look' });
  const outfitId = new URL(await planLink.getAttribute('href'), base).searchParams.get('outfit');
  await planLink.click();
  await page.getByLabel('Your outfit', { exact: true }).waitFor();
  check('Planning retains the selected look', await page.getByLabel('Your outfit', { exact: true }).inputValue() === outfitId);
  for (const route of ['/wardrobe', '/saved', '/history', '/planner', '/insights', '/profile']) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    check(`${route} renders`, await page.locator('h1').count() === 1);
    check(`${route} has no desktop overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: `artifacts/redesign/${route.slice(1)}-desktop.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/studio', '/wardrobe', '/saved', '/history', '/planner', '/insights', '/profile']) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    check(`${route} has no mobile overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    check(`${route} mobile navigation is fully onscreen`, await page.locator('.mobile-nav').evaluate(node => { const rect = node.getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1; }));
    await page.screenshot({ path: `artifacts/redesign/${route === '/studio' ? 'studio' : route.slice(1)}-mobile.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'More navigation' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your style space' });
  check('Mobile More exposes Insights and History', await dialog.getByRole('link', { name: 'Wardrobe insights' }).isVisible() && await dialog.getByRole('link', { name: 'Style history' }).isVisible());
  await page.keyboard.press('Escape');
  check('Escape restores navigation focus', await page.getByRole('button', { name: 'More navigation' }).evaluate(node => node === document.activeElement));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(base + '/studio', { waitUntil: 'networkidle' });
  check('Reduced motion removes garment transforms', await page.locator('.stage-garment').first().evaluate(node => getComputedStyle(node).transform === 'none'));
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.screenshot({ path: 'artifacts/redesign/studio-tablet.png', fullPage: true });
  check('Tablet studio has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.setViewportSize({ width: 320, height: 740 });
  check('Small phone studio has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const fallback = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await fallback.addInitScript(profile => {
    localStorage.setItem('wearly-web-session', JSON.stringify(profile));
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type === 'webgl' ? null : original.call(this, type, ...args); };
  }, profile);
  await fallback.route('**/api/backend/**', route => route.abort());
  const fallbackPage = await fallback.newPage();
  await fallbackPage.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
  await fallbackPage.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
  await fallbackPage.goto(base + '/studio', { waitUntil: 'networkidle' });
  check('No-WebGL fallback remains usable', await fallbackPage.locator('.stage-garment').count() >= 3 && await fallbackPage.getByRole('button', { name: 'Style my outfit', exact: true }).isEnabled());
  await fallbackPage.getByRole('link', { name: 'Set the vibe' }).click();
  check('Mobile shortcut reaches styling controls', await fallbackPage.locator('#style-controls').evaluate(node => node.getBoundingClientRect().top < innerHeight));
  await fallback.route(/\.(png|jpe?g|webp)(\?|$)/, route => route.abort());
  await fallback.route('**/_next/image?**', route => route.abort());
  await fallbackPage.reload({ waitUntil: 'networkidle' });
  await fallbackPage.locator('.stage-garment .image-unavailable').first().waitFor();
  check('Failed garment photos have a readable fallback', await fallbackPage.locator('.stage-garment .image-unavailable').count() >= 1);
  const auth = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await auth.route('**/api/backend/**', route => route.abort());
  const authPage = await auth.newPage();
  for (const route of ['/signin', '/signup', '/forgot-password', '/reset-password']) {
    await authPage.goto(base + route, { waitUntil: 'networkidle' });
    check(`${route} renders`, await authPage.locator('h1').count() === 1);
    await authPage.screenshot({ path: `artifacts/redesign/${route.slice(1)}.png`, fullPage: true });
  }
  check('No runtime errors', errors.length === 0);
  console.log(`PASS: ${checks} redesign, responsive, accessibility and fallback assertions.`);
} finally { await browser.close(); }
