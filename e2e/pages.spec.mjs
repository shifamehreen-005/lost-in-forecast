// @lane: fixture-e2e   @dependency: the real site and server, with a stand-in for Claude
import { test, expect, openReport, button, menu, chat } from './site.mjs';

test('every button in the header opens its page, and Back returns', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'A correct forecast can still be misunderstood' })).toBeVisible();
  for (const [name, address, shows] of [['Report', '#report', 'Add your report'], ['Learn', '#learn-1', 'Turn the report into a picture'], ['About', '#about', 'A correct forecast can still be misunderstood']]) {
    await menu(page, name).click();
    await expect(page.getByRole('heading', { name: shows })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${address}$`));
    await expect(menu(page, name)).toHaveAttribute('aria-current', 'true');
  }
  await menu(page, 'Practise').click();
  await expect(chat(page)).toContainText('What does the season look like for my coffee?');
  await menu(page, 'Tests').click();
  await expect(page.getByRole('heading', { name: 'Tests' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#practice$/);
  await page.reload();
  await expect(chat(page)).toBeVisible();
});

test('About leads to practice, the tech and the test results', async ({ page }) => {
  await page.goto('/#about');
  await button(page, 'See the tech').click();
  await expect(page.getByRole('heading', { name: 'Architecture' })).toBeVisible();
  const tabs = page.locator('.techTabs');
  await button(tabs, 'Test results').click();
  await expect(button(tabs, 'Test results')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#aboutBody')).toContainText('of 146');
  await expect(page.getByRole('link', { name: 'See every test case' })).toBeVisible();
  await button(tabs, 'How it works').click();
  await button(page, 'Back').click();
  await button(page, 'Explain it to Grace').click();
  await expect(chat(page)).toBeVisible();
});

test('the tech page shows a real example of each kind of page it reads', async ({ page }) => {
  await page.goto('/#tech');
  const kinds = page.locator('.kinds button'), shown = page.locator('#kindShown');
  await expect(kinds).toHaveCount(6);
  await expect(kinds.first()).toHaveAttribute('aria-pressed', 'true');
  for (const [name, words, source] of [['Tables', '2nd to 3rd week of October', 'Kenya, page 4'], ['Maps', '50% chance', 'Kenya, page 3'], ['Charts', 'About 100 mm', 'Kenya, page 17'], ['Scans and photos', 'The usual amount, or more', 'Southern Africa, page 5']]) {
    const kind = kinds.filter({ hasText: name });
    await kind.focus();
    await page.keyboard.press('Enter');
    await expect(kind).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.kinds [aria-pressed=true]')).toHaveCount(1);
    await expect(shown).toContainText(words);
    await expect(shown.getByRole('link', { name: source })).toHaveAttribute('href', /^https:.*#page=\d+$/);
  }
});

test('every footer button goes where it says, and links open the named source', async ({ page }) => {
  for (const [name, address] of [['Report', '#report'], ['Practise', '#practice'], ['Learn', '#learn-1'], ['How it works', '#tech'], ['Test results', '#tech'], ['Try the tests', '#tests']]) {
    await page.goto('/#about');
    await button(page.locator('#about footer'), name).click();
    await expect(page).toHaveURL(new RegExp(`${address}$`));
    if (name === 'Test results') await expect(page.locator('#aboutBody')).toContainText('of 146');
  }
  await page.goto('/#about');
  for (const link of await page.locator('#about a').all()) {
    await expect(link).toHaveAttribute('href', /^https:\/\//);
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
});

test('all six lessons work, button by button', async ({ page }) => {
  await page.goto('/#learn-1');
  const note = page.locator('#lessonNote'), choices = page.locator('#controls > button');
  for (let n = 1; n <= 5; n++) {
    await expect(page).toHaveURL(new RegExp(`#learn-${n}$`));
    const seen = new Set();
    for (const choice of await choices.all()) { await choice.click(); seen.add(await note.textContent()); }
    expect(seen.size).toBe(await choices.count()); // each button explains something different
    if (n === 3) {
      await page.getByRole('slider').fill('8');
      await expect(page.locator('#pct')).toHaveText('80%');
      await expect(note).toContainText('8 with more rain');
    }
    await page.getByText('How true is this picture?').click();
    await expect(page.locator('#truthText')).toBeVisible();
    await button(page, 'Next').click();
  }
  await button(page, 'Confusing').click();
  await expect(note).toContainText('Grace understood it');
  await button(page, 'Next example').click();
  await expect(note).toContainText('Example 2 of 36');
  await page.getByLabel('Practise one habit').selectOption({ index: 1 });
  await expect(note).toContainText('Example 1 of');
  await expect(note).not.toContainText('of 36');
  await button(page.getByRole('navigation', { name: 'Lessons' }), '“Median” is the middle season').or(page.getByRole('navigation', { name: 'Lessons' }).getByRole('button').nth(1)).first().click();
  await expect(page).toHaveURL(/#learn-2$/);
  await page.goto('/#learn-6');
  await button(page, "I'm ready to tell Grace").click();
  await expect(chat(page)).toBeVisible();
});

test('the coach answers in Learn', async ({ page }) => {
  await page.goto('/#learn-1');
  await page.getByLabel('Ask the coach anything about this forecast').fill('Will it be dry?');
  await button(page, 'Ask').click();
  await expect(page.locator('#reply')).toHaveText('Test answer: a drier season is more likely.');
  await page.getByLabel('Ask the coach anything about this forecast').fill('Tell me a joke');
  await button(page, 'Ask').click();
  await expect(page.locator('#reply')).toContainText('I can only help with this forecast');
});

test('a ready-made test runs through the same path as an advisor', async ({ page }) => {
  await page.goto('/#tests');
  const panel = page.getByRole('complementary', { name: 'Tests' });
  await expect(panel.getByRole('list', { name: 'All tests' }).getByRole('button')).toHaveCount(36);
  await panel.getByRole('button', { name: /^Chance becomes amount/ }).click();
  await button(panel, 'Run it live').click();
  await expect(panel).toContainText('As expected');
  await expect(chat(page)).toContainText('Test note: a chance became an amount of rain.');
  await expect(button(panel, 'Run the next test')).toBeEnabled();
  await menu(page, 'Practise').click(); // tests stay out of the advisor's own chat
  await expect(chat(page)).not.toContainText('Test note');
});

test('a test that could not run keeps its words in the chat, even with a report open', async ({ page }) => {
  await openReport(page);
  await expect(page.getByText('Low areas may flood.')).toBeAttached(); // the main points are ready
  await menu(page, 'Tests').click();
  await page.route('**/api/explain', (r) => r.fulfill({ status: 502, json: { error: 'No answer this time.' } }));
  page.removeAllListeners('console'); // the browser logs the failed request itself
  const panel = page.getByRole('complementary', { name: 'Tests' });
  await button(panel, 'Run it live').click();
  await expect(panel).toContainText('No answer this time.');
  await expect(chat(page).locator('.msg.you')).toHaveCount(1);
});

test('the side panels resize, hide and come back', async ({ page }) => {
  await page.goto('/#learn-1');
  const handle = page.getByRole('separator', { name: 'Resize the left panel' }), width = async () => Number(await handle.getAttribute('aria-valuenow'));
  const before = await width();
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(width).toBeGreaterThan(before);
  await page.goto('/#tests');
  const right = page.getByRole('separator', { name: 'Resize the right panel' });
  await right.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tests')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tests')).toBeVisible();
});

test('a hidden Tests panel leaves no handle behind on Practise', async ({ page }) => {
  await page.goto('/#tests');
  const right = page.getByRole('separator', { name: 'Resize the right panel' });
  await right.press('Enter');
  await expect(page.locator('#tests')).toBeHidden();
  await expect(right).toBeVisible(); // so the panel can be opened again
  await menu(page, 'Practise').click();
  await expect(right).toBeHidden();
});
