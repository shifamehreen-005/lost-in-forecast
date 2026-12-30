// @lane: fixture-e2e   @dependency: the real site and server, with a stand-in for Claude
import { test, expect, button, menu, chat, openReport, tellGrace, LIKELY_DRIER } from './site.mjs';

test.beforeEach(({ page }) => page.goto('/#practice'));

test('a confusing explanation is caught, helped and then understood', async ({ page }) => {
  await tellGrace(page, 'We will get 30% more rain this season.');
  await expect(chat(page)).toContainText('A wetter season');
  await expect(chat(page)).toContainText('Test note: a chance became an amount of rain.');
  await expect(chat(page).locator('mark')).toHaveText('30% more rain'); // the cause, in the advisor's own message
  await button(chat(page), 'Show me a clearer way').click();
  await expect(chat(page)).toContainText('It will most likely be a drier season. It is not certain.');
  await button(chat(page), 'Try again').click();
  const words = page.getByRole('textbox', { name: 'Explain the forecast to Grace' });
  await expect(words).toHaveValue('We will get 30% more rain this season.');
  await tellGrace(page, LIKELY_DRIER);
  await expect(chat(page)).toContainText('A drier season, but she knows it could change');
  await page.reload();
  await expect(chat(page)).toContainText(LIKELY_DRIER); // a refresh keeps the tries
  await button(page, 'Start over').click();
  await expect(chat(page)).not.toContainText(LIKELY_DRIER);
});

test('a false detail is caught even when Grace expects the right season', async ({ page }) => {
  await tellGrace(page, 'It will probably be drier, but it will rain every day.');
  await expect(chat(page)).toContainText('A drier season');
  await expect(chat(page)).toContainText('The report covers a whole season, not single days.');
});

test('the help buttons show the forecast and a way to start', async ({ page }) => {
  await button(page, 'Show me the forecast').click();
  await expect(chat(page)).toContainText('It is not certain.');
  await expect(chat(page).locator('.pic svg')).toBeVisible();
  await button(page, 'Show me how to start').click();
  await button(chat(page), 'Nobody can promise the rain, but…').click();
  await expect(page.getByRole('textbox', { name: 'Explain the forecast to Grace' })).toHaveValue('Nobody can promise the rain, but ');
});

test('an empty message cannot be sent, and a pasted key is stopped', async ({ page }) => {
  await expect(button(page, 'Send to Grace')).toBeDisabled();
  let sent = 0;
  page.on('request', (r) => { if (r.method() === 'POST') sent++; });
  await tellGrace(page, 'sk-ant-api03-madeupmadeupmadeup');
  await expect(page.getByRole('alert')).toContainText('That looks like an API key.');
  expect(sent).toBe(0);
});

test('a lost connection keeps the words and says what to do', async ({ page }) => {
  await page.route('**/api/explain', (r) => r.abort());
  page.removeAllListeners('console'); // the browser logs the cut connection itself
  await tellGrace(page, LIKELY_DRIER);
  await expect(page.locator('#tellError')).toContainText("Grace can't hear you right now.");
  await expect(page.getByRole('textbox', { name: 'Explain the forecast to Grace' })).toHaveValue(LIKELY_DRIER);
});

test.describe('voice', () => {
  // Stands in for the browser's speech, so this checks what is handed over, not how it sounds.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.spoken = [];
      speechSynthesis.speak = (u) => { window.spoken.push(u.text); setTimeout(() => u.onend?.()); };
      window.SpeechRecognition = class { start() { this.onstart(); this.onresult({ results: [[{ transcript: 'it may be drier' }]] }); } stop() { this.onend(); } };
    });
    await page.reload();
  });
  test("reads Grace's answer aloud only when asked", async ({ page }) => {
    await tellGrace(page, LIKELY_DRIER);
    await expect(chat(page)).toContainText('Test reply: drier');
    expect(await page.evaluate(() => window.spoken)).toEqual([]);
    await button(page, 'Read answers aloud').click();
    await tellGrace(page, LIKELY_DRIER);
    await expect.poll(() => page.evaluate(() => window.spoken.join(' '))).toContain('Test reply: drier');
    await expect(button(page, 'Stop reading aloud')).toHaveAttribute('aria-pressed', 'true');
  });
  test('the microphone writes into the message box', async ({ page }) => {
    await button(page, 'Speak').click();
    await expect(page.getByRole('textbox', { name: 'Explain the forecast to Grace' })).toHaveValue('it may be drier');
    await button(page, 'Stop').click();
    await expect(button(page, 'Speak')).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('3D view', () => {
  test('draws the farm, plays a try and switches back', async ({ page }) => {
    test.slow(); // drawn without a graphics card
    await button(page, '3D').click();
    await expect(page.locator('body')).toHaveClass('deep', { timeout: 30_000 });
    await expect(page.getByText('Grace, farmer')).toBeVisible();
    const picture = await page.locator('#scene').screenshot();
    expect(picture.length).toBeGreaterThan(100_000); // an empty scene is a few kilobytes
    await tellGrace(page, 'We will get 30% more rain this season.');
    await expect(page.locator('#says')).toContainText('I expect a wetter season');
    await expect(chat(page)).toContainText('Test note: a chance became an amount of rain.', { timeout: 15_000 });
    await button(page, 'Watch again').click();
    await menu(page, 'Learn').click();
    for (let n = 2; n <= 6; n++) {
      await button(page, 'Next').click();
      await expect(page).toHaveURL(new RegExp(`#learn-${n}$`));
    }
    await page.reload();
    await expect(page.locator('body')).toHaveClass('deep', { timeout: 30_000 }); // the choice is remembered
    await button(page, 'Simple').click();
    await expect(page.locator('body')).toHaveClass('simple');
    await expect(page.locator('#flat')).toBeVisible();
  });
});
