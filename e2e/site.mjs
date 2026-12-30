// Shared by the browser tests. Every test fails if the page logs an error.
import { test as base, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

export { expect };
export const REPORT = fileURLToPath(new URL('.made/report.pdf', import.meta.url));
export const NO_KEY = 'http://localhost:8802/';
export const LIKELY_DRIER = 'It will probably be drier, but it could still rain more.';

export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) errors.push(m.text()); });
    await use(page);
    expect(errors, 'errors on the page').toEqual([]);
  }
});

export const button = (within, name) => within.getByRole('button', { name, exact: true });
export const menu = (page, name) => button(page.getByRole('banner'), name);
export const chat = (page) => page.getByRole('log', { name: 'Messages' });

export async function tellGrace(page, words) {
  await page.getByRole('textbox', { name: 'Explain the forecast to Grace' }).fill(words);
  await button(page, 'Send to Grace').click();
}
export async function openReport(page) {
  await page.goto('/#report');
  await page.locator('#reportFile').setInputFiles(REPORT);
  await expect(page.getByText('This is a made-up seasonal outlook.')).toBeVisible();
}
/** The citation opens the right page, and its picture really loads. */
export async function expectCitation(page, link, pageNumber, words) {
  await link.click();
  const box = page.getByRole('dialog', { name: '' }).filter({ hasText: `Page ${pageNumber} of the report` });
  await expect(box).toContainText(words);
  await expect.poll(() => box.locator('img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(100);
  await button(box, 'Close').click();
  await expect(box).toHaveCount(0);
}
