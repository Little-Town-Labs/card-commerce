import { test, expect, chromium } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { goto, newStore, save, button } from './workspace.ts';
test('offline tickets survive Chromium process exit and a disconnected profile relaunch', async ({
  baseURL,
}, info) => {
  const profile = await mkdtemp(join(tmpdir(), 'cc-browser-restart-'));
  const launch = () =>
    chromium.launchPersistentContext(profile, {
      headless: true,
      baseURL,
      viewport: info.project.use.viewport,
      hasTouch: info.project.use.hasTouch,
      isMobile: info.project.use.isMobile,
    });
  let context = await launch();
  try {
    let page = await context.newPage();
    await page.goto('/');
    await newStore(page);
    const api = context.request;
    const headers = { 'x-card-action': '1' };
    const { locationId } = await (await api.get('/api/workspace')).json();
    const prod = await api.post('/api/products', {
      headers,
      data: {
        name: 'Reboot',
        collection: 'Nova',
        kind: 'pack',
        variant: 'Standard',
        art: 'Violet',
        code: 'BOOT-1',
        barcode: null,
        priceCents: 499,
      },
    });
    const { id: skuId } = await prod.json();
    const res = await api.post('/api/stock', {
      headers: { ...headers, 'idempotency-key': crypto.randomUUID() },
      data: { locationId, skuId, quantity: 2, action: 'receive' },
    });
    expect(res.ok()).toBe(true);
    await page.reload();
    await goto(page, 'Register');
    await button(page, 'Open register').click();
    await page.getByLabel('Allocate BOOT-1').fill('2');
    await save(page, 'Issue stock & open');
    await expect(page.getByText(/Offline reload ready/)).toBeVisible();
    await context.setOffline(true);
    await button(page, 'Add issued BOOT-1').click();
    await button(page, 'Record test cash').click();
    await expect(page.getByText('1 unsent', { exact: true })).toBeVisible();
    await context.close();
    context = await launch();
    await context.setOffline(true);
    page = await context.newPage();
    await page.goto('/till', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('1 unsent', { exact: true })).toBeVisible();
    await expect(button(page, 'Add issued BOOT-1')).toContainText('1 left');
    await context.setOffline(false);
    await expect(page.getByText('0 unsent', { exact: true })).toBeVisible();
    const { items, receipts } = await (await context.request.get('/api/workspace')).json();
    expect(receipts).toHaveLength(1);
    expect([items[0].onHand, items[0].reserved, items[0].available]).toEqual([1, 1, 0]);
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});
