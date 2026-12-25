import { test, expect, type Page } from '@playwright/test';
import { button, dialog, save, goto, workspaceChecks } from './workspace.ts';
import { provision, openTill, addTestStock } from './inventory-setup.ts';
workspaceChecks();

test('a conflicting checkout opens only with the original amount and tender', async ({
  page,
  context,
}) => {
  await provision(page, 'TABS-1');
  const other = await context.newPage();
  try {
    await other.goto('/');
    for (const tab of [page, other]) {
      await goto(tab, 'Register');
      const add = tab.getByRole('button', { name: /Add Starlight/ });
      await add.click();
      if (tab === other) await add.click();
      await button(tab, 'Checkout').click();
    }
    await expect(dialog(page)).toContainText('$4.99');
    await expect(dialog(other)).toContainText('$9.98');
    await page.getByLabel('Cash received (USD)').fill('5');
    await page.route(
      '**/api/sales',
      async (r) => {
        const stored = await r.fetch();
        expect(stored.ok()).toBe(true);
        await r.abort('failed');
      },
      { times: 1 },
    );
    await save(page, 'Confirm test sale');
    await expect(dialog(page)).toContainText('No confirmation received');
    await save(other, 'Confirm test sale');
    await expect(dialog(other)).toHaveCount(0);
    await button(other, 'Resume checkout').click();
    await expect(dialog(other)).toContainText('$4.99');
    await expect(dialog(other)).toContainText('$5.00');
    await expect(dialog(other)).not.toContainText('$9.98');
    await save(other, 'Check the original sale');
    await expect(dialog(other)).toContainText('$0.01');
    await save(other, 'Done');
    await goto(other, 'Orders');
    await expect(other.getByRole('button', { name: /View order/ })).toHaveCount(1);
  } finally {
    await other.close();
  }
});
test('an older register status cannot clear a newer denial in another tab', async ({
  page,
  context,
}) => {
  await openTill(page);
  // First make the journal require a new verification.
  await page.route('**/api/register/*/status', (r) =>
    r.fulfill({ status: 401, json: { message: 'Session ended' } }),
  );
  await button(page, 'Sync now').click();
  await expect(page.getByRole('heading', { name: 'Sales locked' })).toBeVisible();
  await expect(page.getByText(/Choose the original operator/)).toBeVisible();
  await page.unroute('**/api/register/*/status');
  const other = await context.newPage();
  try {
    let release!: () => void, received!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const delayed = new Promise<void>((resolve) => {
      received = resolve;
    });
    await page.route(
      '**/api/register/*/status',
      async (r) => {
        const result = await r.fetch();
        expect(result.status()).toBe(200);
        received();
        await held;
        await r.fulfill({ response: result });
      },
      { times: 1 },
    );
    await button(page, 'Sync now').click();
    await delayed;
    // End the real synthetic session. A different tab gets the new 401
    // before this tab receives its earlier 200.
    await context.clearCookies();
    const seen = other.waitForResponse((r) => r.url().endsWith('/status') && r.status() === 401);
    await other.goto('/till');
    await seen;
    await expect(other.getByText(/Choose the original operator/)).toBeVisible();
    const staleProcessed = other.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const listener = (event: StorageEvent) => {
            if (event.key === 'cc.deviceChanged') {
              removeEventListener('storage', listener);
              resolve();
            }
          };
          addEventListener('storage', listener);
        }),
    );
    const late = page.waitForResponse((r) => r.url().endsWith('/status') && r.status() === 200);
    release();
    await late;
    await staleProcessed;
    await expect(page.getByRole('heading', { name: 'Sales locked' })).toBeVisible();
    await context.setOffline(true);
    await other.reload({ waitUntil: 'domcontentloaded' });
    await expect(other.getByRole('heading', { name: 'Sales locked' })).toBeVisible();
    await expect(button(other, 'Add issued REG-1')).toHaveCount(0);
  } finally {
    await context.setOffline(false);
    await other.close();
  }
});

async function queueOffer(page: Page, code: string, exampleText: string, units = '3') {
  await button(page, 'New listing').click();
  await page.getByLabel('Filter products').fill(code);
  if (code === 'TEST-WM-B') await page.getByLabel('Sample GTIN-14').fill('99900000000021');
  await expect(page.getByLabel('Seller SKU')).toHaveValue(code);
  await page.getByLabel('Listing quantity').fill(units);
  await save(page, 'Preview listing');
  await expect(dialog(page)).toContainText('Review allocation');
  await dialog(page).getByText('Example payload').click();
  await expect(dialog(page).locator('pre')).toContainText(exampleText);
  await expect(dialog(page).locator('pre')).not.toContainText('costCents');
  await save(page, 'Queue update');
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, 'Review listing ' + code + ' revision 1')).toContainText(
    'Ready for submission',
  );
}
async function update(
  page: Page,
  code: string,
  action: string,
  status: string,
  options: { outcome?: string; observed?: string; node?: string; version?: number } = {},
) {
  const trigger = button(page, 'Review listing ' + code + ' revision ' + (options.version ?? 1));
  await trigger.click();
  if (options.outcome) await page.getByLabel('Test outcome').selectOption(options.outcome);
  if (options.observed !== undefined) await page.getByLabel('Observed quantity').fill(options.observed);
  if (options.node) await page.getByLabel('Observed node').fill(options.node);
  await save(page, action);
  await expect(dialog(page)).toHaveCount(0);
  await expect(trigger).toContainText(status);
}
async function newEvent(page: Page, eventId: string, code: string, expected: string, cancel = false) {
  await button(page, 'Test event').click();
  if (cancel) await page.getByLabel('Event type').selectOption('cancel');
  else await page.getByLabel('Quantity of ' + code).fill('1');
  await page.getByLabel('Order reference').fill('TEST-001');
  await page.getByLabel('Event ID').fill(eventId);
  await save(page, 'Record test event');
  await expect(button(page, 'Review event ' + eventId + ' ' + expected)).toBeVisible();
}
test('eBay simulator keeps held units through outage and mismatch, then reconciles an early cancellation', async ({
  page,
}) => {
  const code = 'TEST-EBAY';
  await provision(page, code);
  await goto(page, 'Marketplaces');
  await queueOffer(page, code, 'FIXED_PRICE');
  await update(page, code, 'Simulate outage', 'Connection failed', { outcome: 'outage' });
  await update(page, code, 'Retry update', 'Ready for submission');
  await update(page, code, 'Simulate submission', 'Awaiting verification');
  await update(page, code, 'Verify result', 'Quantity mismatch', { observed: '0' });
  await update(page, code, 'Verify result', 'Verified', { observed: '3' });
  await button(page, 'Inbox').click();
  await newEvent(page, 'EARLY', code, 'waiting', true);
  await newEvent(page, 'PAID', code, 'applied');
  await newEvent(page, 'REPEAT', code, 'duplicate');
  await button(page, 'Review event EARLY waiting').click();
  await save(page, 'Retry event');
  await expect(button(page, 'Review event EARLY applied')).toContainText('refunded');
  await button(page, 'Listings').click();
  await expect(button(page, 'Edit listing for ' + code)).toContainText('2 · $4.99');
  await goto(page, 'Orders');
  await expect(page.getByRole('button', { name: /View order/ })).toHaveCount(1);
  await expect(page.getByText('refunded', { exact: true })).toBeVisible();
});

test('Amazon preview and retry preserve the verified price until the next update', async ({ page }) => {
  const code = 'TEST-AMAZON';
  const { skuId } = await provision(page, code);
  await goto(page, 'Marketplaces');
  await button(page, 'Amazon').click();
  await queueOffer(page, code, 'LISTING_OFFER_ONLY');
  await update(page, code, 'Simulate submission', 'Awaiting verification');
  await update(page, code, 'Simulate rejection', 'Rejected', { outcome: 'reject' });
  await update(page, code, 'Retry update', 'Ready for submission');
  await update(page, code, 'Simulate submission', 'Awaiting verification');
  await update(page, code, 'Verify result', 'Verified', { observed: '3' });
  const response = await page.request.post('/api/pricing', {
    headers: { 'x-card-action': '1', 'idempotency-key': crypto.randomUUID() },
    data: {
      skuId,
      version: 0,
      channel: 'amazon',
      rule: { discountBps: 0, startsAt: null, endsAt: null, overrideCents: 725 },
    },
  });
  expect(response.ok()).toBeTruthy();
  await goto(page, 'Inventory');
  await goto(page, 'Marketplaces');
  await button(page, 'Amazon').click();
  const edit = button(page, 'Edit listing for ' + code);
  await expect(edit).toContainText('$4.99');
  await expect(edit).toContainText('Local $7.25');
  await edit.click();
  await expect(dialog(page)).toContainText('still priced at $4.99');
  await save(page, 'Preview listing');
  await save(page, 'Queue update');
  await update(page, code, 'Simulate submission', 'Awaiting verification', { version: 3 });
  await update(page, code, 'Verify result', 'Verified', { version: 3, observed: '3' });
  await button(page, 'Listings').click();
  await expect(edit).toContainText('3 · $7.25');
  await expect(edit).not.toContainText('Local $7.25');
});

test('Walmart feed outcomes are independent and an order acknowledgment keeps its node and purchase reference', async ({
  page,
}) => {
  const a = 'TEST-WM-A',
    b = 'TEST-WM-B';
  await provision(page, a);
  await addTestStock(page, b);
  await goto(page, 'Marketplaces');
  await button(page, 'Walmart').click();
  await queueOffer(page, a, 'MP_ITEM');
  await queueOffer(page, b, 'MP_ITEM');
  await button(page, 'Create feed').click();
  await expect(dialog(page).getByRole('checkbox', { checked: true })).toHaveCount(2);
  await dialog(page).getByText('Example payload').click();
  for (const code of [a, b]) await expect(dialog(page).locator('pre')).toContainText(code);
  await save(page, 'Submit sample feed');
  for (const code of [a, b])
    await expect(button(page, 'Review listing ' + code + ' revision 1')).toContainText(
      'Awaiting verification',
    );
  await update(page, a, 'Verify result', 'Verified', { observed: '3', node: 'TEST-NODE' });
  await update(page, b, 'Simulate rejection', 'Rejected', { outcome: 'reject' });
  await button(page, 'Listings').click();
  await expect(button(page, 'Edit listing for ' + a)).toContainText('Verified');
  await expect(button(page, 'Review update for ' + b)).toContainText('Pending');
  await button(page, 'Inbox').click();
  await newEvent(page, 'WMT-1', a, 'applied');
  await button(page, 'Outbox').click();
  await button(page, 'Review acknowledge TEST-001 revision 1').click();
  await dialog(page).getByText('Example payload').click();
  const sample = dialog(page).locator('pre');
  await expect(sample).toContainText('TEST-NODE');
  await expect(sample).toContainText('TEST-001');
  await expect(sample).toContainText(a);
  await expect(sample).not.toContainText(b);
  await save(page, 'Simulate submission');
  await expect(dialog(page)).toHaveCount(0);
});

test('a disputed withdrawal cannot release units on an oversized order without an explicit review', async ({
  page,
}) => {
  const code = 'TEST-RACE';
  await provision(page, code);
  await goto(page, 'Marketplaces');
  await queueOffer(page, code, 'FIXED_PRICE');
  await update(page, code, 'Simulate submission', 'Awaiting verification');
  await update(page, code, 'Verify result', 'Verified', { observed: '3' });
  await button(page, 'Listings').click();
  await button(page, 'Edit listing for ' + code).click();
  await page.getByLabel('Listing quantity').fill('0');
  await save(page, 'Preview listing');
  await save(page, 'Queue update');
  await update(page, code, 'Simulate submission', 'Awaiting verification', { version: 3 });
  await button(page, 'Inbox').click();
  await button(page, 'Test event').click();
  await page.getByLabel('Quantity of ' + code).fill('4');
  await page.getByLabel('Order reference').fill('DELAYED-1');
  await page.getByLabel('Event ID').fill('RISK1');
  await save(page, 'Record test event');
  const pending = button(page, 'Review event RISK1 waiting');
  await expect(pending).toContainText('retained');
  await button(page, 'Outbox').click();
  await update(page, code, 'Confirm previous allocation', 'Discarded', { observed: '3', version: 3 });
  await button(page, 'Inbox').click();
  await pending.click();
  const confirm = page.getByLabel('I verified no test sale occurred');
  await expect(confirm).toHaveCount(0);
  await save(page, 'Retry event');
  await expect(dialog(page)).toHaveCount(0);
  await expect(pending).not.toContainText('retained');
  await expect(pending).toContainText('exceeds');
  await pending.click();
  await confirm.check();
  const input = page.getByLabel('Type the original order reference');
  await input.fill('WRONG');
  await save(page, 'Confirm no test sale');
  await expect(dialog(page)).toContainText('Check the original reference');
  await input.fill('DELAYED-1');
  await save(page, 'Confirm no test sale');
  await expect(button(page, 'Review event RISK1 excluded')).toContainText('confirmed no sale');
  await button(page, 'Listings').click();
  await expect(button(page, 'Edit listing for ' + code)).toContainText('3 · $4.99');
});
