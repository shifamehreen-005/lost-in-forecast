// @lane: fixture-e2e   @dependency: the real site and server, with a stand-in for Claude
import { test, expect, button, menu, chat, tellGrace, openReport, expectCitation, LIKELY_DRIER } from './site.mjs';

test('a new report is described, with working citations', async ({ page }) => {
  await openReport(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Made-up Seasonal Outlook');
  await expect(page.getByAltText('The first page of this report')).toBeVisible();
  const south = page.locator('.intro p').filter({ hasText: 'The south may get less rain.' });
  await expectCitation(page, south.getByRole('button'), 2, 'below-normal rainfall');
  await page.getByText('Main points', { exact: true }).click();
  await expect(page.locator('.points')).toContainText('Low areas may flood.');
  await expectCitation(page, page.locator('.points').getByRole('button').first(), 3, 'low areas of Lira');
  const original = page.getByRole('link', { name: 'Open the original report' });
  const file = await page.request.get(await original.getAttribute('href'));
  expect(file.headers()['content-type']).toContain('application/pdf');
  await button(page, 'Use another report').click();
  await expect(page.getByRole('heading', { name: 'Add your report' })).toBeVisible();
  await expect(page.locator('.saved').getByRole('button', { name: /^Test Weather Office/ }).first()).toBeVisible();
});

test('questions are answered from the report, and other topics are turned down', async ({ page }) => {
  await openReport(page);
  await button(page, 'Ask a question').click();
  const asked = page.locator('.asked');
  await button(page, 'When do the rains start?').click();
  await expect(asked.first()).toContainText('The rains may start around mid-March in the north.');
  await expectCitation(page, asked.first().getByRole('button').first(), 2, 'mid-March');
  const ask = async (words) => { await page.getByRole('textbox', { name: 'Ask a question, or paste a claim to check' }).fill(words); await button(page, 'Ask').click(); };
  await ask('Rain is guaranteed.');
  await expect(asked.first()).toContainText('No, the report says something different');
  await ask('What is the price of coffee?');
  await expect(asked.first()).toContainText('ask a local farming expert');
  await ask('Tell me a joke');
  await expect(asked.first()).toContainText("I'm only here for questions about this forecast.");
  await button(page, 'Back to the report').click();
  await expect(button(page, 'Practice with Grace')).toBeVisible();
});

test("the report's points can be practised one after another", async ({ page }) => {
  await openReport(page);
  await button(page, 'Practice with Grace').click();
  await expect(chat(page)).toContainText('Is my land at risk?');
  await button(page, 'Remind me of the point').click();
  await expect(chat(page)).toContainText('Low areas may flood.');
  await tellGrace(page, 'Something about water.');
  await expect(chat(page)).toContainText("Test note: she can't tell what may happen.");
  await button(chat(page), 'Show me a clearer way').click();
  await expect(chat(page)).toContainText('Low areas may flood. This is for Lira.');
  await tellGrace(page, 'Low areas in Lira may flood.');
  await button(chat(page), 'Next: Drainage').click();
  await expect(chat(page)).toContainText('What should I do first?');
  await tellGrace(page, 'Dig drainage channels before the rains.');
  await expect(chat(page)).toContainText('That was every point in the report.');
  await page.getByRole('list', { name: 'Points from your report' }).getByRole('button').first().click();
  await expect(chat(page)).toContainText('Low areas in Lira may flood.'); // earlier tries are kept
});

test('choosing a region gives its own forecast to practise', async ({ page }) => {
  await openReport(page);
  await page.getByText('Main points', { exact: true }).click();
  await button(page, 'Choose my region').click();
  const place = page.getByRole('combobox', { name: 'Your district or county' });
  await place.fill('Nowhere');
  await button(page, 'Show my forecast').click();
  await expect(page.locator('#reportBody')).toContainText('The report does not name Nowhere.');
  await expect(button(page, 'Choose South Region')).toHaveText('Choose'); // screen readers hear which one
  await place.fill('Rakai');
  await button(page, 'Show my forecast').click();
  await expect(page.locator('.brief')).toContainText('less rain than usual', { ignoreCase: true });
  await expectCitation(page, page.locator('.brief').getByRole('button', { name: /^Page 2/ }).first(), 2, 'below-normal');
  await button(page, 'Play it aloud').click();
  await button(page.locator('.brief'), 'Stop').click();
  await page.getByText('More', { exact: true }).click();
  await page.getByText("The report's own words").click();
  await expect(page.locator('blockquote.given')).toContainText('below-normal rainfall');
  await button(page, 'Change place').click();
  await place.fill('Gulu');
  await button(page, 'Show my forecast').click();
  await expect(page.locator('.brief')).toContainText('mid-March');
  await button(page, 'Practice with Grace').click();
  await tellGrace(page, 'Expect the usual rain, or more, but nobody can promise.');
  await expect(chat(page)).toContainText('She understood you.');
});

test('a file that is not a report is refused kindly', async ({ page }) => {
  await page.goto('/#report');
  await page.locator('#reportFile').setInputFiles({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.from(' ') });
  await expect(page.locator('#reportBody .error')).not.toBeEmpty();
  await expect(page.getByText('Choose a file')).toBeVisible();
});

test('the practice example opens without a file', async ({ page }) => {
  await page.goto('/#report');
  await page.locator('.saved').getByRole('button', { name: /^Practice example/ }).click();
  await expect(page.locator('.brief')).toContainText('less rain than usual');
  await button(page, 'Practice with Grace').click();
  await expect(chat(page)).toBeVisible();
});

async function chooseRegion(page, district) {
  await page.getByRole('combobox', { name: 'Your district or county' }).fill(district);
  await button(page, 'Show my forecast').click();
  await expect(page.locator('.brief')).toBeVisible();
}

test.describe('leaving while Grace is still answering', () => {
  const NORTH = 'Expect the usual rain, or more, but nobody can promise.';
  const slowGrace = (page) => page.route('**/api/explain', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });

  test('and coming back: your words are above her answer', async ({ page }) => {
    await page.goto('/#practice');
    await slowGrace(page);
    await tellGrace(page, LIKELY_DRIER);
    await menu(page, 'Learn').click();
    await menu(page, 'Practise').click();
    await expect(chat(page)).toContainText('She understood you.');
    await expect(chat(page).locator('.msg.you')).toHaveText([LIKELY_DRIER]);
  });

  test('choosing another region: the try and the coach stay with the first one', async ({ page }) => {
    await openReport(page);
    await page.getByText('Main points', { exact: true }).click();
    await button(page, 'Choose my region').click();
    await chooseRegion(page, 'Gulu');
    await button(page, 'Practice with Grace').click();
    await slowGrace(page);
    const coached = page.waitForRequest('**/api/coach');
    const wrong = 'We will get 30% more rain this season.';
    await tellGrace(page, wrong);
    await menu(page, 'Report').click();
    await button(page, 'Change place').click();
    await chooseRegion(page, 'Rakai');
    expect((await coached).postDataJSON().place).toBe(0); // the north, where it was said
    await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('tries-') && sessionStorage[k].includes('30% more')).map((k) => k.slice(-2)))).toEqual(['-0']);
    await menu(page, 'Practise').click();
    await expect(chat(page)).not.toContainText(wrong);
  });

  const slowly = (page) => page.route('**/api/say', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });

  test('opening Tests: they can be run once she has answered', async ({ page }) => {
    await openReport(page);
    await button(page, 'Practice with Grace').click();
    await expect(chat(page)).toContainText('Is my land at risk?');
    await slowly(page);
    await tellGrace(page, 'Low areas in Lira may flood.');
    await menu(page, 'Tests').click();
    await expect(button(page, 'Run it live')).toBeDisabled();
    await expect(button(page, 'Run it live')).toBeEnabled();
  });

  test('opening another report: the answer stays with the first one', async ({ page }) => {
    await openReport(page);
    await button(page, 'Practice with Grace').click();
    await expect(chat(page)).toContainText('Is my land at risk?');
    await slowly(page);
    const answered = page.waitForResponse('**/api/say');
    await tellGrace(page, 'Low areas in Lira may flood.');
    await menu(page, 'Report').click();
    await button(page, 'Use another report').click();
    await page.locator('#reportFile').setInputFiles({ name: 'second.txt', mimeType: 'text/plain', buffer: Buffer.from('A second made-up outlook. ' + 'Farmers are advised to dig drainage channels before the rains. '.repeat(3)) });
    await expect(page.getByText('Main points', { exact: true })).toBeVisible();
    await answered;
    await button(page, 'Practice with Grace').click();
    await expect(page.locator('#send')).toBeVisible();
    await expect(chat(page)).not.toContainText('Low areas in Lira may flood.');
    await tellGrace(page, 'Dig drainage channels before the rains.'); // and the page still works
    await expect(chat(page)).toContainText('Dig drainage channels before the rains.');
  });
});
