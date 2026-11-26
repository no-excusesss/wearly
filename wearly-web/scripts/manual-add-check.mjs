import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const executablePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseURL = process.env.TEST_BASE_URL ?? 'http://localhost:3100';
const testImage = fileURLToPath(new URL('../public/wardrobe/tops-catalog.png', import.meta.url));

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage();

try {
  await page.addInitScript(() => {
    if (!localStorage.getItem('wearly-browser-test-initialized')) {
      localStorage.removeItem('wearly-web-state');
      localStorage.setItem('wearly-browser-test-initialized', 'true');
    }
    localStorage.setItem('wearly-web-session', JSON.stringify({
      id: 'browser-test-user',
      name: 'Browser Test',
      email: 'browser-test@wearly.local',
      gender: 'nonbinary',
      styles: [],
      moods: [],
    }));
  });

  await page.goto(`${baseURL}/wardrobe`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'My wardrobe' }).waitFor();
  const initialSummary = await page.getByText('58 pieces, ready to become something new.').isVisible();

  await page.getByRole('button', { name: 'Add a piece' }).click();
  await page.getByTestId('image-input').setInputFiles(testImage);
  await page.getByLabel('Item name').fill('Manual test teal tee');
  await page.getByLabel('Category').selectOption('top');
  await page.getByLabel('Colour').fill('Teal');
  await page.getByLabel('Style').fill('Casual');
  await page.getByLabel('Season').selectOption('All season');
  await page.getByTestId('add-item-form').getByRole('button', { name: 'Add to wardrobe' }).click();

  await page.getByText('Manual test teal tee was added to your wardrobe.').waitFor();
  await page.getByRole('heading', { name: 'Manual test teal tee' }).waitFor();
  const afterAddSummary = await page.getByText('59 pieces, ready to become something new.').isVisible();

  await page.reload({ waitUntil: 'networkidle' });
  const persisted = await page.getByRole('heading', { name: 'Manual test teal tee' }).isVisible();

  await page.getByRole('button', { name: 'Bottoms', exact: true }).click();
  const hiddenByFilter = !(await page.getByRole('heading', { name: 'Manual test teal tee' }).isVisible());
  await page.getByRole('button', { name: 'Tops', exact: true }).click();
  const visibleInTops = await page.getByRole('heading', { name: 'Manual test teal tee' }).isVisible();

  const malePage = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
  await malePage.addInitScript(() => {
    localStorage.setItem('wearly-web-state', JSON.stringify({
      seedVersion: 2,
      wardrobe: [{
        id: 'default-old-dress',
        name: 'Old default dress',
        imageUri: '/occasions/party.png',
        category: 'dress',
        color: 'Black',
        style: 'Evening',
        season: 'All season',
        isDefault: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      }],
      outfits: [],
    }));
    localStorage.setItem('wearly-web-session', JSON.stringify({
      id: 'male-browser-test-user',
      name: 'Male Test',
      email: 'male-test@wearly.local',
      gender: 'man',
      styles: [],
      moods: [],
    }));
  });
  await malePage.goto(`${baseURL}/wardrobe`, { waitUntil: 'networkidle' });
  const maleSeedCount = await malePage.getByText('43 pieces, ready to become something new.').isVisible();
  await malePage.getByRole('button', { name: 'Dresses', exact: true }).click();
  const maleDressDefaultsHidden = await malePage.getByRole('heading', { name: 'No pieces found' }).isVisible();

  await malePage.goto(baseURL + '/studio', { waitUntil: 'networkidle' });
  if (process.env.STUDIO_SCREENSHOT) await malePage.screenshot({ path: process.env.STUDIO_SCREENSHOT, fullPage: true });
  const wardrobeSections = malePage.getByRole('button', { name: 'Wardrobe sections' });
  await wardrobeSections.click();
  const compactWardrobeDropdown = await malePage.getByRole('listbox', { name: 'Choose wardrobe sections' }).isVisible()
    && await malePage.getByRole('listbox', { name: 'Choose wardrobe sections' }).getByRole('option').count() === 7;
  const controlPanel = malePage.locator('.fit-controls');
  const controlsBox = await controlPanel.boundingBox();
  if (!controlsBox) throw new Error('Styling form did not render.');
  const initialScroll = await controlPanel.evaluate((element) => element.scrollTop);
  await malePage.mouse.move(controlsBox.x + controlsBox.width / 2, controlsBox.y + controlsBox.height - 45);
  await malePage.mouse.wheel(0, 600);
  await malePage.waitForFunction((previous) => document.querySelector('.fit-controls').scrollTop > previous, initialScroll, { timeout: 5000 });
  await malePage.waitForFunction(() => {
    const panel = document.querySelector('.fit-controls').getBoundingClientRect();
    const button = document.querySelector('.fit-controls .style-button').getBoundingClientRect();
    return button.top >= panel.top && button.bottom <= panel.bottom;
  }, undefined, { timeout: 5000 });
  const studioScrollsWithWardrobeOpen = await wardrobeSections.getAttribute('aria-expanded') === 'true'
    && await malePage.getByRole('listbox', { name: 'Choose wardrobe sections' }).isVisible();
  if (process.env.STUDIO_OPEN_SCREENSHOT) await malePage.locator('.fitting-room').screenshot({ path: process.env.STUDIO_OPEN_SCREENSHOT });
  await wardrobeSections.click();
  const fittingStage = malePage.locator('.fit-model-stage');
  const stageBox = await fittingStage.boundingBox();
  if (!stageBox) throw new Error('Fitting-room character stage was not rendered.');
  await malePage.mouse.move(stageBox.x + stageBox.width * 0.7, stageBox.y + stageBox.height * 0.45);
  await malePage.mouse.down();
  await malePage.mouse.move(stageBox.x + stageBox.width * 0.25, stageBox.y + stageBox.height * 0.45, { steps: 6 });
  await malePage.mouse.up();
  const occasionPicker = malePage.getByRole('button', { name: 'Occasion', exact: true });
  const swipedCharacterSrc = await malePage.locator('.fit-model-image img').getAttribute('src');
  const swipeChangedOccasion = (await occasionPicker.innerText()).includes('Casual') && swipedCharacterSrc?.includes('casual.png');
  const genderedTransparentCharacter = decodeURIComponent(swipedCharacterSrc ?? '').includes('/characters/man/casual.png');
  const gestureHintClearOfCharacter = await malePage.getByText('Swipe to change occasion', { exact: true }).isVisible();

  await occasionPicker.click();
  await malePage.getByRole('option', { name: /Gym/ }).click();
  const gymCharacterSrc = await malePage.locator('.fit-model-image img').getAttribute('src');
  const manualOccasionSelection = (await occasionPicker.innerText()).includes('Gym') && gymCharacterSrc?.includes('gym.png');
  await malePage.getByRole('button', { name: 'Style my outfit' }).click();
  await malePage.locator('.result-panel').waitFor();
  const gymItems = (await malePage.locator('.result-image figcaption strong').allTextContents()).map((name) => name.toLowerCase());
  const gymLookIsAppropriate = gymItems.includes('grey joggers')
    && gymItems.includes('black running trainers')
    && !gymItems.some((name) => ['cardigan', 'chino', 'sandal', 'loafer', 'dress'].some((word) => name.includes(word)));

  await occasionPicker.click();
  await malePage.getByRole('option', { name: /Custom/ }).click();
  await malePage.locator('.result-panel').waitFor({ state: 'detached' });
  const styleButton = malePage.getByRole('button', { name: 'Style my outfit' });
  const customInitiallyBlocked = await styleButton.isDisabled();
  await malePage.getByLabel('Occasion name').fill('Rooftop launch');
  await malePage.getByLabel('Occasion details').fill('Evening outdoors with a smart-casual dress code.');
  const customEnabledAfterBrief = await styleButton.isEnabled();
  await styleButton.click();
  await malePage.locator('.result-panel').waitFor();
  const customResultText = await malePage.locator('.result-panel').innerText();
  const customBriefUsed = customResultText.includes('Rooftop launch') && customResultText.includes('Evening outdoors');

  const womanPage = await browser.newPage();
  await womanPage.addInitScript(() => {
    localStorage.removeItem('wearly-web-state');
    localStorage.setItem('wearly-web-session', JSON.stringify({
      id: 'woman-browser-test-user',
      name: 'Woman Test',
      email: 'woman-test@wearly.local',
      gender: 'woman',
      styles: [],
      moods: [],
    }));
  });
  await womanPage.goto(baseURL + '/studio', { waitUntil: 'networkidle' });
  await womanPage.getByRole('button', { name: 'Occasion', exact: true }).click();
  await womanPage.getByRole('option', { name: /Wedding/ }).click();
  await womanPage.getByRole('button', { name: 'Style my outfit' }).click();
  await womanPage.locator('.result-panel').waitFor();
  const weddingOutfit = await womanPage.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')).outfits[0]);
  const weddingCategories = weddingOutfit.items.map((item) => item.category);
  const weddingItems = weddingOutfit.items.map((item) => item.name.toLowerCase());
  const dressIsCompleteCore = weddingCategories.includes('dress')
    && !weddingCategories.includes('top')
    && !weddingCategories.includes('bottom');
  const dressHasCompatibleFinishers = weddingCategories.includes('shoes')
    && weddingCategories.some((category) => category === 'jacket' || category === 'accessory')
    && !weddingItems.some((name) => ['puffer', 'bomber', 'denim', 'overshirt', 'sport bag', 'gym bag', 'backpack', 'baseball cap'].some((word) => name.includes(word)));
  const bagAndAccessoryTogether = weddingCategories.filter((category) => category === 'accessory').length === 2
    && weddingItems.some((name) => name.includes('clutch'));
  const displayedPieces = (await womanPage.locator('.result-image figcaption strong').allTextContents()).map((name) => name.toLowerCase());
  const everySuggestedPiecePresented = weddingItems.length > 4
    && displayedPieces.length === weddingItems.length
    && weddingItems.every((name) => displayedPieces.includes(name));
  if (process.env.STYLE_RESULT_SCREENSHOT) await womanPage.locator('.result-panel').screenshot({ path: process.env.STYLE_RESULT_SCREENSHOT });
  await womanPage.setViewportSize({ width: 390, height: 844 });
  const mobileResultFits = await womanPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  if (process.env.STYLE_RESULT_SCREENSHOT) await womanPage.locator('.result-panel').screenshot({ path: process.env.STYLE_RESULT_SCREENSHOT.replace(/\.png$/, '-mobile.png') });
  await womanPage.getByRole('button', { name: 'Save look', exact: true }).click();
  await womanPage.getByRole('button', { name: 'Wear this look', exact: true }).click();
  const resultActionsWork = await womanPage.getByRole('button', { name: 'Saved', exact: true }).isVisible()
    && await womanPage.getByRole('button', { name: 'Wear again', exact: true }).isVisible();

  const result = {
    initialSeedCount: initialSummary,
    countIncremented: afterAddSummary,
    persistedAfterReload: persisted,
    categoryFiltering: hiddenByFilter && visibleInTops,
    genderFilteredDefaults: maleSeedCount && maleDressDefaultsHidden,
    genderedTransparentCharacter,
    gestureHintClearOfCharacter,
    compactWardrobeDropdown,
    studioScrollsWithWardrobeOpen,
    swipeChangesOccasion: swipeChangedOccasion,
    manualOccasionSelection,
    gymRecommendationIsActivityAppropriate: gymLookIsAppropriate,
    dressNeverMixesWithSeparates: dressIsCompleteCore,
    dressUsesCompatibleFinishers: dressHasCompatibleFinishers,
    bagAndAccessoryTogether,
    everySuggestedPiecePresented,
    mobileResultFits,
    resultActionsWork,
    customInitiallyBlocked,
    customEnabledAfterBrief,
    customBriefUsed,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!Object.values(result).every(Boolean)) process.exitCode = 1;
} finally {
  await browser.close();
}
