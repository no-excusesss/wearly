import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3201';
await mkdir('artifacts/landing', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
let checks = 0;
const check = (label, value) => { assert(value, label); checks++; };
try {
  const guest = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await guest.route('**/api/backend/**', route => route.abort());
  const page = await guest.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base, { waitUntil: 'networkidle' });
  check('Guests see the public homepage without a sign-in redirect', new URL(page.url()).pathname === '/' && await page.locator('h1').innerText() === 'More outfits.\nSame wardrobe.');
  check('Homepage has its own title and description', (await page.title()).includes('More outfits') && (await page.locator('meta[name="description"]').getAttribute('content')).includes('Organise'));
  check('Landing has no app sidebar or mobile app navigation', await page.locator('.sidebar, .mobile-nav').count() === 0);
  check('All three product steps are present', await page.locator('.lp-step').count() === 3);
  check('Demo is explicitly marked as sample content', await page.getByText('Sample wardrobe', { exact: true }).isVisible());
  check('Preview omits the decorative orbit, pedestal and sticker', await page.locator('.lp-look-orbit, .lp-look-platform, .lp-scene-sticker').count() === 0);
  check('Mixed preview is the default', await page.getByRole('group', { name: 'Preview style' }).getByRole('button', { name: 'Mixed', exact: true }).getAttribute('aria-pressed') === 'true');
  check('Both complete sample looks are visible on first visit', await page.locator('.lp-mixed-look').count() === 2 && await page.locator('.lp-outfit-piece').count() === 6);
  check('Editorial photography includes a man and a woman', await page.locator('.lp-perspective-photo img[alt*="a man"]').count() === 1 && await page.locator('.lp-perspective-photo img[alt*="a woman"]').count() === 1);
  for (const style of ['Mixed', 'Feminine', 'Masculine']) {
    await page.getByRole('group', { name: 'Preview style' }).getByRole('button', { name: style, exact: true }).click();
    for (const occasion of ['Work', 'Off duty', 'Dinner']) {
      await page.getByRole('group', { name: 'Preview occasion' }).getByRole('button', { name: occasion, exact: true }).click();
      check(`${style} ${occasion} has complete sample looks`, await page.locator('.lp-outfit-piece').count() === (style === 'Mixed' ? 6 : 3) && await page.locator('.lp-outfit-piece strong').evaluateAll(nodes => nodes.every(n => n.textContent.trim().length > 3)));
    }
  }
  check('Public demo never imports a wardrobe into browser storage', await page.evaluate(() => !JSON.parse(localStorage.getItem('wearly-web-state') ?? 'null')?.wardrobe?.length));
  const question = page.locator('.lp-faq details').first();
  await question.locator('summary').focus();
  await page.keyboard.press('Enter');
  check('FAQ works with the keyboard', await question.getAttribute('open') !== null);
  await question.locator('summary').click();
  for (const size of [{ width: 1440, height: 1000 }, { width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 740 }]) {
    await page.setViewportSize(size);
    await page.goto(base, { waitUntil: 'networkidle' });
    check(`${size.width}: page has no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    check(`${size.width}: navigation stays inside the viewport`, await page.locator('.lp-nav').evaluate(node => { const r = node.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
    check(`${size.width}: navbar uses compact height`, (await page.locator('.lp-nav').boundingBox()).height <= 64);
    await page.evaluate(() => window.scrollTo({ top: 650, behavior: 'instant' }));
    check(`${size.width}: navbar remains pinned while scrolling`, await page.locator('.lp-header').evaluate(node => Math.abs(node.getBoundingClientRect().top) <= 1));
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    check(`${size.width}: hero actions retain compact standard size`, await page.locator('.lp-hero-actions .button').evaluate(node => node.getBoundingClientRect().height <= 40));
    await page.locator('.lp-perspective-photo img').first().scrollIntoViewIfNeeded();
    await page.locator('.lp-perspective-photo img').evaluateAll(images => Promise.all(images.map(img => img.complete && img.naturalWidth ? Promise.resolve() : new Promise((resolve, reject) => { img.addEventListener('load', resolve, {once:true}); img.addEventListener('error', () => reject(new Error('Inspiration image failed')), {once:true}); }))));
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: `artifacts/landing/home-${size.width}.png`, fullPage: true });
    check(`${size.width}: all demo clothing remains visible`, await page.locator('.lp-outfit-piece').evaluateAll(nodes => { const scene = document.querySelector('.lp-demo').getBoundingClientRect(); return nodes.every(node => { const r = node.getBoundingClientRect(); return r.left >= scene.left + 2 && r.right <= scene.right - 2; }); }));
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  check('Reduced motion removes decorative panel tilt', await page.locator('.lp-demo').evaluate(node => getComputedStyle(node).transform === 'none'));
  await page.locator('.lp-nav').getByRole('link', { name: 'Get started' }).click();
  await page.waitForURL('**/signup');
  check('Get started reaches signup', await page.getByRole('button', { name: 'Create my account', exact: true }).isVisible());
  await page.locator('.auth-mobile-brand').getByRole('link', { name: 'Wearly home' }).click();
  await page.waitForURL(base + '/');
  await page.getByRole('navigation', { name: 'Website navigation' }).getByRole('link', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/signin');
  check('Sign in reaches the existing authentication screen', await page.getByRole('button', { name: 'Sign in', exact: true }).isVisible());
  await page.goto(base + '/studio', { waitUntil: 'networkidle' });
  await page.waitForURL('**/signin');
  check('Studio remains protected for guests', true);

  if (!process.argv.includes('--public-only')) {
  const member = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await member.addInitScript(() => localStorage.setItem('wearly-web-session', JSON.stringify({ id: 'landing-member', name: 'Landing Member', email: 'landing@wearly.local', gender: 'woman', moods: ['confident'], styles: [] })));
  await member.route('**/api/backend/**', route => route.abort());
  const signedIn = await member.newPage();
  await signedIn.goto(base, { waitUntil: 'networkidle' });
  check('Authenticated visitors can still view the public homepage', new URL(signedIn.url()).pathname === '/');
  await signedIn.getByRole('navigation', { name: 'Website navigation' }).getByRole('link', { name: 'Open studio', exact: true }).click();
  await signedIn.waitForURL('**/studio');
  await signedIn.getByRole('heading', { name: 'Same wardrobe. New energy.' }).waitFor();
  check('Authenticated homepage action opens the studio', await signedIn.locator('.fitting-room').isVisible());
  await signedIn.goto(base + '/signin', { waitUntil: 'networkidle' });
  await signedIn.waitForURL('**/studio');
  check('Authenticated signin redirects to the studio', true);
  await signedIn.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
  check('Viewing the public example did not populate a member wardrobe', await signedIn.locator('.wardrobe-card').count() === 0);
  await signedIn.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
  await signedIn.locator('.wardrobe-card').first().waitFor();
  const styleLink = signedIn.locator('.wardrobe-item-tools a').first();
  check('Wardrobe styling links target the relocated studio', (await styleLink.getAttribute('href')).startsWith('/studio?item='));
  await styleLink.click();
  await signedIn.waitForURL('**/studio?item=*');
  check('Item deep links still open the studio', await signedIn.locator('.fitting-room').isVisible());

  }
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await noJs.newPage();
  await staticPage.goto(base, { waitUntil: 'load' });
  check('Homepage headline is rendered without JavaScript', await staticPage.locator('h1').innerText() === 'More outfits.\nSame wardrobe.');
  check('Signup link works without JavaScript', await staticPage.locator('.lp-hero-actions a[href="/signup"]').count() === 1);
  check('No client runtime errors', errors.length === 0);
  console.log(`PASS: ${checks} landing, interactive preview, responsive, accessibility and auth-routing assertions.`);
} finally { await browser.close(); }
