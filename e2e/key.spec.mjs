// @lane: fixture-e2e   @dependency: the site without a key of its own, like the live one. The key here is made up.
import { test, expect, button, chat, tellGrace, NO_KEY, LIKELY_DRIER } from './site.mjs';

const KEY = 'sk-ant-api03-' + 'x'.repeat(40);

test('a visitor is asked for a key, can use it and can delete it', async ({ page, context }) => {
  await page.goto(NO_KEY + '#practice');
  await tellGrace(page, LIKELY_DRIER);
  const box = page.getByRole('dialog', { name: 'Use your Claude API key' });
  await expect(box).toBeVisible();
  await button(box, 'Use this key').click();
  await expect(box).toContainText('Paste your key first.');
  await box.getByLabel('Your key').fill('hello');
  await button(box, 'Use this key').click();
  await expect(box.locator('#keyError')).not.toBeEmpty();
  await box.getByLabel('Your key').fill(KEY);
  await button(box, 'Use this key').click();
  await expect(box).toBeHidden();
  await tellGrace(page, LIKELY_DRIER);
  await expect(chat(page)).toContainText('A drier season');
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]));
  expect(kept + JSON.stringify(await context.cookies())).not.toContain('sk-ant');
  await button(page, 'Key added').click();
  await button(page, 'Delete key').click();
  await expect(page.getByText('Your key is deleted from this page.')).toBeVisible();
  await button(page, 'Close').click();
  await expect(button(page, 'Add your key')).toBeVisible();
});

test('a reload forgets the key', async ({ page }) => {
  await page.goto(NO_KEY + '#about');
  await button(page, 'Add your key').click();
  await page.getByLabel('Your key').fill(KEY);
  await button(page, 'Use this key').click();
  await expect(button(page, 'Key added')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Add your key')).toBeVisible();
});
