import { test, expect } from '@playwright/test';
import { STORAGE_KEY } from '../../src/game.js';
import { generatePuzzle, seededRandom } from '../../src/sudoku.js';
import { createGame, serializeGame } from '../../src/game.js';

const fixture = generatePuzzle(40, seededRandom(42));
const firstEmpty = fixture.puzzle.indexOf(0);
const cell = (page, index) => page.getByRole('gridcell').nth(index);
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);

async function seedGame(page, game = createGame(fixture), seedCount = 40) {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: STORAGE_KEY, value: serializeGame(game, seedCount),
  });
}

async function ready(page) {
  await page.goto('./');
  await expect(page.getByRole('grid')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByRole('gridcell')).toHaveCount(81);
}

test('fresh generation, exact slider count, persistence and responsive touch controls', async ({ page, isMobile }, testInfo) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const externalRequests = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173/')) externalRequests.push(request.url());
  });
  await ready(page);
  expect((await saved(page)).game.puzzle.filter(Boolean)).toHaveLength(40);
  const slider = page.getByLabel('Starting digits');
  if (isMobile) {
    const bounds = await slider.boundingBox();
    await page.touchscreen.tap(bounds.x + bounds.width - 2, bounds.y + bounds.height / 2);
  } else {
    await slider.focus();
    await page.keyboard.press('End');
  }
  await expect(page.locator('#seed-output')).toHaveText('55');
  expect((await saved(page)).game.puzzle.filter(Boolean)).toHaveLength(40);
  await page.getByRole('button', { name: 'New puzzle' }).click();
  await expect.poll(async () => (await saved(page)).game.puzzle.filter(Boolean).length).toBe(55);
  const data = await saved(page);
  const index = data.game.puzzle.indexOf(0);
  if (isMobile) {
    await cell(page, index).tap();
    await page.getByRole('button', { name: `Enter ${data.game.solution[index]}`, exact: true }).tap();
  } else {
    await cell(page, index).click();
    await page.keyboard.press(String(data.game.solution[index]));
  }
  await expect(cell(page, index)).toHaveText(String(data.game.solution[index]));
  page.on('dialog', (dialog) => dialog.accept());
  await page.reload();
  await expect(cell(page, index)).toHaveText(String(data.game.solution[index]));
  await expect(page.getByLabel('Starting digits')).toHaveValue('55');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const control of await page.locator('.number, #erase, #new-game, #print').all()) {
    const bounds = await control.boundingBox();
    expect(bounds.width).toBeGreaterThanOrEqual(44);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
  }
  expect(await cell(page, 0).boundingBox()).toMatchObject({ width: expect.any(Number) });
  await page.screenshot({ path: testInfo.outputPath('playing.png'), fullPage: true });
  expect(errors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test('immutable givens, keyboard navigation, erase, conflicts and focus', async ({ page }) => {
  await seedGame(page);
  await ready(page);
  const given = fixture.puzzle.findIndex(Boolean);
  await cell(page, given).click();
  await page.keyboard.press('Backspace');
  await page.getByRole('button', { name: 'Enter 9', exact: true }).click();
  await expect(cell(page, given)).toHaveText(String(fixture.puzzle[given]));
  await expect(cell(page, given)).toHaveAttribute('aria-readonly', 'true');
  await cell(page, firstEmpty).click();
  const related = fixture.puzzle.findIndex((value, i) => value && Math.floor(i / 9) === Math.floor(firstEmpty / 9));
  await page.keyboard.press(String(fixture.puzzle[related]));
  await expect(cell(page, firstEmpty)).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.press('Backspace');
  await expect(cell(page, firstEmpty)).toHaveText('');
  await page.getByRole('button', { name: 'Enter 4', exact: true }).click();
  await expect(cell(page, firstEmpty)).toHaveText('4');
  await page.getByRole('button', { name: 'Erase', exact: true }).click();
  await expect(cell(page, firstEmpty)).toHaveText('');
  await cell(page, 0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(cell(page, 1)).toBeFocused();
  await expect(cell(page, 1)).toHaveAttribute('aria-selected', 'true');
  await expect(cell(page, 2)).toHaveClass(/related/);
  await expect(cell(page, 1)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowDown');
  await expect(cell(page, 10)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(cell(page, 9)).toBeFocused();
  await page.keyboard.press('End');
  await expect(cell(page, 17)).toBeFocused();
  await cell(page, 5).focus();
  await page.keyboard.press('ArrowUp');
  await expect(cell(page, 5)).toBeFocused();
  await cell(page, 77).focus();
  await page.keyboard.press('ArrowDown');
  await expect(cell(page, 77)).toBeFocused();
});

test('restart and new puzzle confirm destructive changes; navigation can be cancelled', async ({ page }) => {
  await seedGame(page);
  await ready(page);
  await cell(page, firstEmpty).click();
  await page.keyboard.press('7');
  await page.getByRole('button', { name: 'Restart', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await expect(cell(page, firstEmpty)).toHaveText('7');
  await page.getByRole('button', { name: 'Restart', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restart', exact: true }).click();
  await expect(cell(page, firstEmpty)).toHaveText('');
  await cell(page, firstEmpty).click();
  await page.keyboard.press('8');
  await page.getByRole('button', { name: 'New puzzle', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cell(page, firstEmpty)).toHaveText('8');
  const navigation = page.waitForEvent('dialog');
  const attempt = page.evaluate(() => { window.location.href = 'about:blank'; });
  const warning = await navigation;
  expect(warning.type()).toBe('beforeunload');
  await warning.dismiss();
  await attempt;
  await expect(cell(page, firstEmpty)).toHaveText('8');
  await page.getByRole('button', { name: 'New puzzle', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'New puzzle', exact: true }).click();
  await expect.poll(async () => (await saved(page)).game.puzzle).not.toEqual(fixture.puzzle);
  expect((await saved(page)).game.entries).toEqual((await saved(page)).game.puzzle);
});

test('completion feedback follows actual entries, and can be erased', async ({ page }, testInfo) => {
  const game = createGame(fixture);
  game.entries = [...game.solution];
  game.entries[firstEmpty] = 0;
  await seedGame(page, game);
  await ready(page);
  await cell(page, firstEmpty).click();
  await page.getByRole('button', { name: `Enter ${game.solution[firstEmpty]}`, exact: true }).click();
  await expect(page.locator('#status')).toContainText('Puzzle complete');
  await expect(page.getByRole('grid')).toHaveClass(/complete/);
  await page.screenshot({ path: testInfo.outputPath('complete.png'), fullPage: true });
  await page.getByRole('button', { name: 'Erase', exact: true }).click();
  await expect(page.locator('#status')).not.toContainText('complete');
});

test('print flow renders only original givens with strong box borders on A4 and Letter', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'PDF checks run once in desktop Chromium.');
  const game = createGame(fixture);
  game.entries = [...game.solution];
  await seedGame(page, game);
  await ready(page);
  await page.evaluate(() => { window.print = () => { document.body.dataset.printRequested = 'yes'; }; });
  await page.getByRole('button', { name: 'Print', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-print-requested', 'yes');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.app')).toBeHidden();
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.locator('.print-puzzle')).toBeVisible();
  const printed = await page.locator('#print-board td').allTextContents();
  expect(printed).toEqual(fixture.puzzle.map((digit) => digit ? String(digit) : ''));
  expect(printed.filter(Boolean)).toHaveLength(40);
  const border = await page.locator('#print-board td').nth(2).evaluate((element) => {
    const style = getComputedStyle(element);
    return { box: parseFloat(style.borderRightWidth), cell: parseFloat(style.borderLeftWidth) };
  });
  expect(border.box).toBeGreaterThan(border.cell * 2);
  const bounds = await page.locator('.print-puzzle').boundingBox();
  expect(bounds.width).toBeLessThan(644);
  expect(bounds.height).toBeLessThan(700);
  for (const format of ['A4', 'Letter']) {
    const pdf = await page.pdf({ path: testInfo.outputPath(`sudoku-${format}.pdf`), format, printBackground: false });
    expect(pdf.byteLength).toBeGreaterThan(1000);
    expect(pdf.toString('latin1').match(/\/Type \/Page\b/g)).toHaveLength(1);
  }
  await page.screenshot({ path: testInfo.outputPath('print.png'), fullPage: true });
});

test('bad storage and unavailable storage are visible, recoverable failures', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, '{broken'), STORAGE_KEY);
  await ready(page);
  await expect(page.getByRole('alert')).toContainText('could not be restored');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Storage blocked', 'SecurityError'); };
  });
  await cell(page, 0).click();
  await expect(page.getByRole('alert')).toContainText('could not save');
  await expect(page.locator('#save-note')).toHaveText('Not saved');
  await expect(page.getByRole('gridcell')).toHaveCount(81);
});

test('generation failure keeps the current game and allows recovery', async ({ page }) => {
  const game = createGame(fixture);
  game.entries[firstEmpty] = 7;
  await seedGame(page, game);
  await page.route('**/generator.worker-*.js', (route) => route.abort());
  await ready(page);
  await page.getByRole('button', { name: 'New puzzle', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'New puzzle', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('could not load');
  await expect(cell(page, firstEmpty)).toHaveText('7');
  expect((await saved(page)).game).toEqual(game);
  await expect(page.getByRole('button', { name: 'New puzzle', exact: true })).toBeEnabled();
  await page.unroute('**/generator.worker-*.js');
  await page.getByRole('button', { name: 'New puzzle', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'New puzzle', exact: true }).click();
  await expect.poll(async () => (await saved(page)).game.puzzle).not.toEqual(fixture.puzzle);
  await expect(page.getByRole('alert')).toBeHidden();
});

test('common portrait widths keep the board and controls within the viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Additional layout widths run once.');
  await seedGame(page);
  await ready(page);
  for (const width of [320, 360, 375, 390, 414, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const bounds = await page.getByRole('grid').boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.width).toBeGreaterThanOrEqual(290);
    const fontSize = await cell(page, 0).evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(fontSize).toBeGreaterThanOrEqual(20);
  }
});
