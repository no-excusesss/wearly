import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const api = 'http://127.0.0.1:4100/api';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
let checks = 0;
const check = (name, value) => {
  assert(value, name);
  checks++;
};
const password = 'Gender-test-password';
const choices = [
  { id: 'woman', name: 'Woman' },
  { id: 'man', name: 'Man' },
  { id: 'nonbinary', name: 'Non-binary' },
];
const occasions = [
  'Work',
  'Casual',
  'Date',
  'Party',
  'Wedding',
  'Travel',
  'Dinner',
  'Interview',
  'Gym',
  'Custom',
];
let currentPage;
async function proxy(context) {
  await context.route('**/api/backend/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      '/api/backend',
      '',
    );
    await route.fulfill({
      response: await route.fetch({ url: `${api}${path}` }),
    });
  });
}
const state = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));
const serverProfile = (page) =>
  page.evaluate(
    async () => (await (await fetch('/api/backend/auth/me')).json()).user,
  );
const sync = (page) =>
  page
    .getByText('Private wardrobe · Cloud up to date', { exact: true })
    .waitFor();
async function chooseOccasion(page, label) {
  await page.getByRole('button', { name: 'Occasion', exact: true }).click();
  await page.getByRole('option').filter({ hasText: label }).click();
}
async function navigate(page, route) {
  const links = page.locator(`a[href="${route}"]`);
  for (let index = 0; index < (await links.count()); index++) {
    if (await links.nth(index).isVisible()) {
      await links.nth(index).click();
      await page.waitForURL(`${base}${route}`);
      return;
    }
  }
  await page.goto(`${base}${route}`, { waitUntil: 'networkidle' });
}
try {
  for (const choice of choices) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      timezoneId: 'Africa/Lagos',
    });
    await proxy(context);
    const page = await context.newPage();
    currentPage = page;
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const email = `gender-${choice.id}-${Date.now()}@example.com`;
    await page.goto(`${base}/signup`, { waitUntil: 'networkidle' });
    check(
      `${choice.id}: signup makes no gender assumption`,
      (await page.locator('.gender-options [aria-pressed="true"]').count()) ===
        0,
    );
    await page.getByLabel('Full name', { exact: true }).fill('Gender Test');
    await page.getByLabel('Email address', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm password', { exact: true }).fill(password);
    await page.locator('.terms-check input').check();
    await page
      .getByRole('button', { name: 'Create my account', exact: true })
      .click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'Choose your gender' })
      .waitFor();
    check(
      `${choice.id}: signup requires explicit gender`,
      new URL(page.url()).pathname === '/signup',
    );
    await page
      .locator('.gender-options')
      .getByRole('button', { name: new RegExp(`^${choice.name}\\b`) })
      .click();
    await page
      .getByRole('button', { name: 'Create my account', exact: true })
      .click();
    await sync(page);
    check(
      `${choice.id}: signup persists gender in backend`,
      (await serverProfile(page)).gender === choice.id,
    );
    for (const occasion of occasions) {
      await chooseOccasion(page, occasion);
      const slug = occasion.toLowerCase();
      check(
        `${choice.id}: ${occasion} uses correct character`,
        decodeURIComponent(
          await page.locator('.fit-model-image img').getAttribute('src'),
        ).includes(`/characters/${choice.id}/${slug}.png`),
      );
    }
    await navigate(page, '/wardrobe');
    await page.getByRole('button', { name: 'Dresses', exact: true }).click();
    check(
      `${choice.id}: gender-specific default wardrobe`,
      choice.id === 'man'
        ? (await page.locator('.wardrobe-card').count()) === 0
        : (await page.locator('.wardrobe-card').count()) === 9,
    );
    await navigate(page, '/profile');
    await page
      .getByRole('button', { name: 'Edit personal details', exact: true })
      .click();
    check(
      `${choice.id}: edit profile exposes persisted gender`,
      (await page
        .getByRole('dialog')
        .locator('input[name="gender"]')
        .inputValue()) === choice.id,
    );
    await page.keyboard.press('Escape');
    if (choice.id === 'woman') {
      await navigate(page, '/studio');
      await chooseOccasion(page, 'Wedding');
      await page
        .getByRole('button', { name: 'Style my outfit', exact: true })
        .click();
      await page.locator('#styled-result').waitFor();
      const look = (await state(page)).outfits[0];
      check(
        'Woman wedding suggestion uses feminine default pieces',
        look.items.some(
          (item) =>
            item.audience?.includes('woman') && !item.audience?.includes('man'),
        ),
      );
      await page
        .locator('#styled-result')
        .getByRole('button', { name: 'Save look', exact: true })
        .click();
      await page
        .locator('#styled-result')
        .getByRole('button', { name: 'Wear this look', exact: true })
        .click();
      await sync(page);
      await page.waitForFunction(async (lookId) => {
        const current = await (await fetch('/api/backend/me/state')).json();
        return (
          current.state?.outfits.some(
            (entry) => entry.id === lookId && entry.saved,
          ) &&
          current.state?.wearEvents.some((entry) => entry.outfitId === lookId)
        );
      }, look.id);
      await page.waitForFunction(() => {
        const profile = JSON.parse(localStorage.getItem('wearly-web-session'));
        return localStorage.getItem(`wearly-dirty:${profile.id}`) !== 'true';
      });
      // Seed a plan and an owned item through the test account's normal versioned API.
      await page.evaluate(async (lookId) => {
        const current = await (await fetch('/api/backend/me/state')).json();
        const dress = current.state.wardrobe.find(
          (item) => item.category === 'dress',
        );
        current.state.wardrobe.push({
          ...dress,
          id: 'owned-piece',
          name: 'My personally uploaded piece',
          isDefault: false,
        });
        current.state.plans.push({
          id: 'woman-plan',
          date: '2099-01-01',
          time: '09:00',
          title: 'Feminine default look plan',
          occasion: 'wedding',
          outfitId: lookId,
          notes: '',
        });
        const r = await fetch('/api/backend/me/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            state: current.state,
            expectedRevision: current.revision,
          }),
        });
        if (!r.ok) throw new Error('Failed to seed test account');
      }, look.id);
      await navigate(page, '/profile');
      await page.reload({ waitUntil: 'networkidle' });
      await sync(page);
      await page
        .getByRole('button', { name: 'Edit personal details', exact: true })
        .click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Gender', exact: true }).click();
      await dialog.getByRole('option', { name: /^Man\b/ }).click();
      await dialog
        .getByRole('button', { name: 'Save details', exact: true })
        .click();
      check(
        'Profile gender changes immediately',
        (await state(page)).profile.gender === 'man',
      );
      await page.keyboard.press('Escape');
      await sync(page);
      check(
        'Edited gender is saved to backend',
        (await serverProfile(page)).gender === 'man',
      );
      await page.reload({ waitUntil: 'networkidle' });
      check(
        'Edited gender survives reload',
        (await state(page)).profile.gender === 'man',
      );
      await navigate(page, '/studio');
      check(
        'Edited profile updates studio character',
        decodeURIComponent(
          await page.locator('.fit-model-image img').getAttribute('src'),
        ).includes('/characters/man/work.png'),
      );
      await page
        .getByRole('button', { name: 'Style my outfit', exact: true })
        .click();
      await page.locator('#styled-result').waitFor();
      check(
        'Edited profile filters subsequent suggestions',
        (await state(page)).outfits[0].items.every(
          (item) =>
            !item.isDefault || !item.audience || item.audience.includes('man'),
        ),
      );
      await page
        .locator('#styled-result .result-image')
        .first()
        .getByRole('button', { name: 'Swap piece', exact: true })
        .click();
      const picker = page.getByRole('dialog', { name: /^Swap / });
      const names = await picker.getByRole('option').allTextContents();
      const hiddenDefaults = (await state(page)).wardrobe.filter(
        (item) =>
          item.isDefault && item.audience && !item.audience.includes('man'),
      );
      check(
        'Swap picker does not leak other-gender defaults',
        !hiddenDefaults.some((item) =>
          names.some((name) => name.includes(item.name)),
        ),
      );
      await page.keyboard.press('Escape');
      await navigate(page, '/saved');
      check(
        'Saved looks obey current gender',
        (await page.locator('.outfit-card').count()) === 0,
      );
      await navigate(page, '/history');
      check(
        'History obeys current gender',
        (await page.locator('.timeline-row').count()) === 0,
      );
      await navigate(page, '/planner');
      check(
        'Planner obeys current gender',
        (await page.locator('.plan-card').count()) === 0,
      );
      await page
        .getByRole('button', { name: 'Notifications', exact: true })
        .click();
      check(
        'Notifications obey current gender',
        !(
          await page
            .getByRole('region', { name: 'Upcoming outfit plans' })
            .innerText()
        ).includes('Feminine default look plan'),
      );
      await page.keyboard.press('Escape');
      await navigate(page, '/insights');
      check(
        'Insights obey current gender',
        (await page
          .locator('.insight-card')
          .first()
          .locator('strong')
          .innerText()) === '0',
      );
      await navigate(page, '/wardrobe');
      await page.getByRole('button', { name: 'Dresses', exact: true }).click();
      check(
        'Owned uploads stay while feminine defaults are hidden',
        (await page.locator('.wardrobe-card').count()) === 1 &&
          (await page
            .getByRole('heading', {
              name: 'My personally uploaded piece',
              exact: true,
            })
            .isVisible()),
      );
      const second = await browser.newContext();
      await proxy(second);
      const other = await second.newPage();
      await other.goto(`${base}/signin`, { waitUntil: 'networkidle' });
      await other.getByLabel('Email address', { exact: true }).fill(email);
      await other.getByLabel('Password', { exact: true }).fill(password);
      await other.getByRole('button', { name: 'Sign in', exact: true }).click();
      await sync(other);
      check(
        'Another device sign-in restores backend gender',
        (await state(other)).profile.gender === 'man' &&
          decodeURIComponent(
            await other.locator('.fit-model-image img').getAttribute('src'),
          ).includes('/characters/man/work.png'),
      );
      await second.close();
      await navigate(page, '/profile');
      await page.getByRole('button', { name: 'Woman', exact: true }).click();
      await sync(page);
      check(
        'Quick profile gender control also persists',
        (await serverProfile(page)).gender === 'woman',
      );
      await navigate(page, '/saved');
      check(
        'Switching back restores hidden looks without deletion',
        (await page.locator('.outfit-card').count()) === 1 &&
          (await state(page)).wearEvents.length === 1,
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await navigate(page, '/profile');
    await page
      .getByRole('button', { name: 'Edit personal details', exact: true })
      .click();
    check(
      `${choice.id}: mobile gender field stays readable and within viewport`,
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Gender', exact: true })
        .evaluate((node) => {
          const r = node.getBoundingClientRect();
          return (
            r.left >= 0 &&
            r.right <= innerWidth &&
            parseFloat(getComputedStyle(node).fontSize) >= 15
          );
        }),
    );
    check(`${choice.id}: no runtime errors`, errors.length === 0);
    await context.close();
  }
  console.log(
    `PASS: ${checks} backend gender, characters, wardrobe, profile edit and cross-device assertions.`,
  );
} catch (error) {
  if (currentPage && !currentPage.isClosed()) {
    console.log(
      'Gender diagnostic:',
      currentPage.url(),
      await currentPage.locator('.sync-strip').allTextContents(),
    );
    await currentPage.screenshot({
      path: 'artifacts/gender-diagnostic.png',
      fullPage: true,
    });
  }
  throw error;
} finally {
  await browser.close();
}
