import { test, expect } from '@playwright/test';
import { seedLookup } from '../volume.ts';
import { goto, newStore, workspaceChecks } from './workspace.ts';
workspaceChecks();

test('register lookup at pilot test volume', async ({ page }) => {
  test.setTimeout(60000);
  await newStore(page);
  const { retailer, locationId } = await (await page.request.get('/api/workspace')).json();
  await seedLookup(retailer);
  const start = performance.now();
  const response = await page.request.get('/api/workspace');
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.items).toHaveLength(10000);
  const elapsed = performance.now() - start;
  const last = result.items.at(-1);
  const res = await page.request.post('/api/stock', {
    headers: { 'x-card-action': '1', 'idempotency-key': crypto.randomUUID() },
    data: { locationId, skuId: last.id, action: 'receive', quantity: 100 },
  });
  expect(res.ok()).toBe(true);
  await page.reload();
  await goto(page, 'Register');
  const scan = page.getByLabel('Scan at register');
  const durations: number[] = [];
  // Start at Enter on the populated field. Stop on the first rendered basket amount change.
  await page.evaluate(() => {
    const input = document.querySelector('[aria-label="Scan at register"]')!;
    const amount = document.querySelector('.basketColumn .total')!;
    input.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key !== 'Enter') return;
      const started = performance.now();
      const observer = new MutationObserver(() => {
        observer.disconnect();
        amount.setAttribute('data-duration', String(performance.now() - started));
      });
      observer.observe(amount, { subtree: true, characterData: true, childList: true });
    });
  });
  const basket = page.locator('.basketColumn .total');
  for (let i = 1; i <= 30; i++) {
    await scan.fill(last.barcode);
    await scan.press('Enter');
    await expect(basket).toContainText('$' + (i * 4.99).toFixed(2));
    const duration = await basket.getAttribute('data-duration');
    expect(duration).toBeTruthy();
    durations.push(Number(duration));
  }
  const p95 = durations.sort((a, b) => a - b)[Math.ceil(0.95 * durations.length) - 1]!;
  console.log(
    '10,000 offers, 30 scans, Enter to basket DOM p95 ' +
      p95.toFixed(1) +
      ' ms. A single loopback workspace fetch and parse took ' +
      elapsed.toFixed(0) +
      ' ms.',
  );
  expect(p95).toBeLessThan(300);
});
