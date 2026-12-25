import { test, expect } from '@playwright/test';
import { goto, button, dialog, save, newStore, workspaceChecks } from './workspace.ts';
workspaceChecks();
test('link an exact sealed reference, reopen and unlink without changing price', async ({
  page,
  request,
}) => {
  const response = await request.post('/api/card-data/sync', {
    headers: { authorization: 'Bearer ' + process.env.CARD_CATALOG_SYNC },
    data: {
      version: 1,
      category: 68,
      stamp: new Date().toISOString(),
      items: [
        {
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
  await page.getByLabel('Search live catalog').fill('Sunrise OP12');
  await button(page, 'Use Booster box').click();
  await expect(dialog(page)).toContainText('Link on save');
  await expect(page.getByLabel('Price (USD)')).toHaveValue('26.55');
  await save(page, 'Add product');
  await expect(dialog(page)).toHaveCount(0);
  const search = page.getByLabel('Search inventory');
  await search.fill('BOX-TEST');
  await search.press('Enter');
  await expect(dialog(page)).toContainText('$14.00');
  await expect(dialog(page)).toContainText('$26.55');
  page.once('dialog', async (d) => d.accept());
  await button(page, 'Remove catalog link').click();
  await expect(button(page, 'Search live One Piece catalog')).toBeVisible();
  await expect(dialog(page)).toContainText('$26.55');
});
