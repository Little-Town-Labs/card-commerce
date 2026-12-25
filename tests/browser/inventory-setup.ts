import { expect, type Page } from '@playwright/test';
import { button, goto, save, newStore } from './workspace.ts';
export async function provision(page: Page, code: string, priceCents = 499, quantity = 12) {
  await newStore(page);
  return addTestStock(page, code, priceCents, quantity);
}
export async function addTestStock(page: Page, code: string, priceCents = 499, quantity = 12) {
  const api = page.request;
  const headers = { 'x-card-action': '1' };
  const { locationId } = await (await api.get('/api/workspace')).json();
  const prod = await api.post('/api/products', {
    headers,
    data: {
      name: 'Starlight',
      collection: 'Nova',
      kind: 'pack',
      variant: 'Standard',
      art: 'Violet',
      code,
      barcode: null,
      priceCents,
    },
  });
  expect(prod.ok()).toBe(true);
  const { id: skuId } = await prod.json();
  const receive = await api.post('/api/stock', {
    headers: { ...headers, 'idempotency-key': crypto.randomUUID() },
    data: { locationId, skuId, quantity, action: 'receive' },
  });
  expect(receive.ok()).toBe(true);
  await page.reload();
  await expect(page.getByLabel('Active location')).toBeVisible();
  return { locationId, skuId };
}
export async function openTill(page: Page, reader = false) {
  await provision(page, 'REG-1', 499, 3);
  await goto(page, 'Register');
  await button(page, 'Open register').click();
  await page.getByLabel('Opening cash (USD)').fill('50.00');
  await page.getByLabel('Allocate REG-1').fill('3');
  if (reader) await page.getByLabel('Enable pending card simulation').check();
  await save(page, 'Issue stock & open');
  await expect(page).toHaveURL(/\/till$/);
  await expect(page.getByText(/Offline reload ready/)).toBeVisible({ timeout: 10000 });
}
