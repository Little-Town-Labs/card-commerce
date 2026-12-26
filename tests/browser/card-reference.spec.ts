import { test, expect } from '@playwright/test';
import { goto, button, dialog, save, newStore, workspaceChecks } from './workspace.ts';
workspaceChecks();
test('link an exact sealed reference, reopen and unlink without changing price', async ({
  page,
  request,
}) => {
  const imageUrl = 'https://tcgplayer-cdn.tcgplayer.com/product/17_200w.jpg';
  await page.route(/product\/1[78]_200w/, async (route) => {
    expect(route.request().headers().referer).toBeUndefined();
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="120"><rect width="80" height="120" fill="teal"/></svg>',
    });
  });
  const response = await request.post('/api/card-data/sync', {
    headers: { authorization: 'Bearer ' + process.env.CARD_CATALOG_SYNC },
    data: {
      version: 2,
      category: 68,
      stamp: new Date().toISOString(),
      items: [
        ...['Foil', 'Normal'].map((finish) => ({
          imageUrl: imageUrl.replace('17_', '18_'),
          g: 22,
          p: 18,
          finish,
          kind: 'printing',
          code: 'OP12',
          name: 'Horizon',
          number: 'OP12-009',
          cents: finish === 'Foil' ? 2125 : 100,
          bps: 100,
        })),
        {
          imageUrl: null,
          g: 22,
          p: 19,
          finish: 'Special',
          kind: 'printing',
          code: 'OP12',
          name: 'Missing',
          number: null,
          cents: null,
          bps: null,
        },
        {
          imageUrl,
          g: 22,
          p: 17,
          finish: 'Normal',
          kind: 'sealed',
          code: 'OP12',
          name: 'Sunrise Booster Box',
          number: null,
          cents: 1400,
          bps: -200,
        },
      ],
    },
  });
  expect(response.status()).toBe(200);
  await newStore(page);
  await goto(page, 'Inventory');
  await button(page, 'Add product').click();
  await page.getByLabel('Price (USD)').fill('26.55');
  await page.getByLabel('SKU', { exact: true }).fill('BOX-TEST');
  await button(page, 'Search live One Piece catalog').click();
  const query = page.getByLabel('Search live catalog');
  await query.fill('Horizon Foil');
  const preview = page.getByRole('button', { name: /Preview artwork/ }).first();
  await preview.click();
  const enlarged = page.getByRole('dialog', { name: 'Artwork preview' });
  await expect(enlarged).toContainText('OP12-009');
  await expect(enlarged.locator('img')).toHaveJSProperty('naturalWidth', 80);
  await page.keyboard.press('Escape');
  await expect(enlarged).toHaveCount(0);
  await expect(query).toHaveValue('Horizon Foil');
  await button(page, 'Compare').click();
  await expect(button(page, 'Selected')).toHaveCount(1);
  await query.fill('Horizon Normal');
  await button(page, 'Compare now').click();
  const pair = page.getByRole('dialog', { name: 'Compare variants' });
  const cards = pair.locator('section');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Foil');
  await expect(cards.first()).toContainText('$21.25');
  await expect(cards.last()).toContainText('Normal');
  await expect(cards.last()).toContainText('$1.00');
  expect(
    await cards.evaluateAll((nodes) => {
      const [a, b] = nodes.map((n) => n.getBoundingClientRect());
      return !!a && !!b && a.top === b.top && a.right <= b.left && b.right <= innerWidth;
    }),
  ).toBe(true);
  await pair.getByRole('button', { name: 'Close', exact: true }).click();
  await query.fill('Missing');
  await button(page, 'Compare now').click();
  await expect(pair).toContainText('Artwork unavailable');
  await expect(pair).toContainText('Price unavailable');
  await page.keyboard.press('Escape');
  await button(page, 'Clear').click();
  await expect(button(page, 'Compare')).toBeVisible();
  await expect(page.getByLabel('Price (USD)')).toHaveValue('26.55');
  await query.fill('Sunrise OP12');
  const art = dialog(page).locator('img.staffArt').first();
  await expect(art).toHaveAttribute('src', imageUrl);
  await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(80);
  await button(page, 'Use Booster box').click();
  await expect(art).toBeVisible();
  await expect(dialog(page)).toContainText('Link on save');
  await expect(page.getByLabel('Price (USD)')).toHaveValue('26.55');
  await save(page, 'Add product');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator('img.staffArt:visible')).toHaveCount(1);
  const search = page.getByLabel('Search inventory');
  await search.fill('BOX-TEST');
  await search.press('Enter');
  await expect(dialog(page)).toContainText('$14.00');
  await expect(art).toBeVisible();
  await expect(dialog(page)).toContainText('$26.55');
  page.once('dialog', async (d) => d.accept());
  await button(page, 'Remove catalog link').click();
  await expect(button(page, 'Search live One Piece catalog')).toBeVisible();
  await expect(dialog(page).locator('img.staffArt')).toHaveCount(0);
  await page.route(imageUrl, (route) => route.abort());
  await button(page, 'Search live One Piece catalog').click();
  await query.fill('Sunrise OP12');
  await expect(button(page, 'Choose Booster box')).toBeVisible();
  await expect(dialog(page).locator('img.staffArt')).toHaveCount(0);
  await expect(dialog(page)).toContainText('$26.55');

  await button(page, 'Close').click();
  await search.fill('');
  await button(page, 'Add product').click();
  await page.getByLabel('Price (USD)').fill('7.59');
  await page.getByLabel('SKU', { exact: true }).fill('SINGLE-1');
  await button(page, 'Search live One Piece catalog').click();
  await query.fill('Horizon Foil');
  await button(page, 'Use One Piece single').click();
  const language = page.getByRole('combobox', { name: 'Language', exact: true });
  const condition = page.getByRole('combobox', { name: 'Condition', exact: true });
  await expect(language).toHaveValue('');
  await expect(condition).toHaveValue('');
  await save(page, 'Add product');
  await expect(language).toBeVisible();
  await language.selectOption('JA');
  await condition.selectOption('LP');
  await save(page, 'Add product');
  await expect(dialog(page)).toHaveCount(0);
  await search.fill('OP12-009 Japanese Lightly');
  await expect(
    page
      .getByText('Horizon · Foil · JA · LP · ID 18', { exact: true })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await search.fill('SINGLE-1');
  await search.press('Enter');
  await expect(dialog(page)).toContainText('Japanese · Lightly Played');
  await expect(dialog(page)).toContainText('$7.59');
  await expect(button(page, 'Remove catalog link')).toHaveCount(0);
  await expect(button(page, 'Add variant')).toHaveCount(0);
  await expect(dialog(page).getByRole('button', { name: 'Receive stock', exact: true })).toBeVisible();
});
