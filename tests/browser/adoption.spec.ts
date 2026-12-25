import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import { button, dialog, goto, save, newStore, workspaceChecks } from './workspace.ts';
import { previousReceipt } from '../prior-receipt.ts';
import { addTestStock, provision } from './inventory-setup.ts';
workspaceChecks();

async function post(page: Page, path: string, data: object) {
  const res = await page.request.post('/api/' + path, {
    headers: { 'x-card-action': '1', 'idempotency-key': crypto.randomUUID() },
    data,
  });
  expect(res.ok(), path).toBe(true);
  return res.json();
}

test('reports show posting dates, current physical value and a private full-store file', async ({
  page,
}) => {
  const { skuId, locationId } = await provision(page, 'REPORT-1');
  await post(page, 'pricing', {
    skuId,
    channel: 'counter',
    version: 0,
    costCents: 125,
    rule: { discountBps: 0, startsAt: null, endsAt: null, overrideCents: null },
  });
  const receipt = await post(page, 'sales', { locationId, items: [{ skuId, quantity: 2 }] });
  await goto(page, 'Reports');
  await expect(page.getByText('Net collected').first()).toBeVisible();
  const row = page.locator('details').filter({ hasText: 'Counter' });
  await row.locator('summary').click();
  await expect(row).toContainText('$9.98');
  await expect(row).toContainText('$7.48');
  await button(page, 'By day').click();
  await expect(page.locator('details')).toHaveCount(1);
  await page.getByLabel('From date').fill('2011-01-03');
  await page.getByLabel('To date').fill('2011-01-01');
  await button(page, 'Apply dates').click();
  await expect(page.getByText('Choose an end date on or after the start date.')).toBeVisible();
  await page.getByLabel('To date').fill('2011-01-04');
  await button(page, 'Apply dates').click();
  await expect(page.getByText('Showing 2011-01-03 to 2011-01-04')).toBeVisible();
  await expect(page.locator('.stat').filter({ hasText: 'Net collected' })).toContainText('$0.00');
  await button(page, 'Stock value').click();
  await page.getByLabel('Filter inventory value').fill('REPORT-1');
  await expect(page.getByText('10 on hand')).toBeVisible();
  await expect(page.locator('.ccAsset')).toContainText('$12.50');
  await button(page, 'Export records').click();
  await expect(dialog(page)).toContainText('All locations');
  const download = page.waitForEvent('download');
  await save(page, 'Download JSON');
  const file = await download;
  const json = JSON.parse(await readFile(await file.path(), 'utf-8'));
  expect(file.suggestedFilename()).toMatch(/card-commerce-.*\.json$/);
  expect(json.format).toBe('card-commerce/v1');
  expect(json.datasets.sales[0].id).toBe(receipt.id);
  expect(json.counts.movements).toBe(2);
  await expect(dialog(page)).toHaveCount(0);
});

test('review the three mirrors, apply one count, inspect source history and block a repeat', async ({
  page,
}) => {
  await newStore(page);
  await goto(page, 'Imports');
  const file = page.waitForEvent('download');
  await button(page, 'Sample file').click();
  const original = await file;
  await page.getByLabel('Choose a sample file').setInputFiles(await original.path());
  await button(page, 'Preview import').click();
  await expect(page.getByRole('heading', { name: '3 SKUs from 9 source rows' })).toBeVisible();
  await expect(page.getByText('Different counts')).toBeVisible();
  const source = page.getByLabel('Use source for PRISM-BX');
  const note = page.getByLabel('Reason for PRISM-BX');
  await source.selectOption('Shopify');
  await note.fill('Tested physical count');
  await button(page, 'Review opening stock').click();
  await expect(page.getByText(/40 units across 3 SKUs/)).toBeVisible();
  await button(page, 'Edit choices').click();
  await expect(source).toHaveValue('Shopify');
  await expect(note).toHaveValue('Tested physical count');
  await button(page, 'Review opening stock').click();
  await page.getByLabel('I checked the location and counts').check();
  await button(page, 'Apply opening stock').click();
  const batch = page.locator('summary').filter({ hasText: 'View decisions' });
  await expect(batch).toHaveCount(1);
  await batch.click();
  await expect(page.getByText('Tested physical count')).toBeVisible();
  await expect(page.getByText('POS-PRISM-BX')).toBeVisible();
  await button(page, 'Use sample').click();
  await button(page, 'Preview import').click();
  await expect(page.getByText(/Correct the blocked rows/)).toBeVisible();
  await expect(button(page, 'Review opening stock')).toHaveCount(0);
  await button(page, 'Change file').click();
  await page.getByLabel('Inventory rows').fill('[{"secret":"fake"}]');
  await button(page, 'Preview import').click();
  await expect(page.getByText(/Check row 1/)).toBeVisible();
  await goto(page, 'Reports');
  await button(page, 'Stock value').click();
  await expect(page.locator('.stat').filter({ hasText: 'On hand' })).toContainText('40');
  await expect(page.locator('.ccAsset')).toHaveCount(3);
});

test('pilot corrects one source without losing evidence and leaves the live switch unavailable', async ({
  page,
}) => {
  await newStore(page);
  await goto(page, 'Pilot');
  await expect(page.getByText('Simulation only')).toBeVisible();
  await button(page, 'Compare Cart.com').click();
  const submit = async (ref: string, count: string) => {
    await page.getByLabel('Source reference').fill(ref);
    await page.getByLabel('Orders placed').fill(count);
    await page.getByLabel('Net payments (USD)').fill('0.00');
    await page.getByLabel('Net tax (USD)').fill('0');
    await page.getByLabel('Closing stock (JSON)').fill('[]');
    await save(page, 'Record comparison');
    await expect(dialog(page)).toHaveCount(0);
  };
  await submit('FIRST-CLOSE', '1');
  await page.getByText('1 difference', { exact: true }).click();
  await expect(page.getByText('Store 0', { exact: true })).toBeVisible();
  await button(page, 'Correct Cart.com').click();
  await submit('SECOND-CLOSE', '0');
  await expect(page.getByText('Matched', { exact: true })).toBeVisible();
  await expect(page.locator('.ccEntry')).toHaveCount(2);
  await button(page, '30-day review').click();
  await expect(page.getByText('0 of 30 days matched')).toBeVisible();
  await expect(page.getByText(/explicit owner decision/)).toBeVisible();
  await expect(page.getByRole('button', { name: /start cutover|switch systems/i })).toHaveCount(0);
  const days = page.locator('button.ccCalendar');
  await expect(days).toHaveCount(30);
  const date = await days.last().locator('b').innerText();
  await days.last().click();
  await expect(page.getByLabel('Business day')).toHaveValue(date);
  await expect(page.getByText('No observations recorded for this day.')).toBeVisible();
});
test('record a checkpoint, replay the order and detect later activity', async ({ page }) => {
  const { locationId, skuId } = await provision(page, 'ROLL');
  const order = { locationId, items: [{ skuId, quantity: 2 }] };
  await goto(page, 'Pilot');
  await button(page, 'Rollback').click();
  await button(page, 'Create checkpoint').click();
  await save(page, 'Save checkpoint');
  await expect(button(page, 'Rehearse rollback')).toBeVisible();
  const receipt = await post(page, 'sales', order);
  await button(page, 'Rehearse rollback').click();
  await save(page, 'Run rehearsal');
  await expect(page.getByText('Reconciled', { exact: true })).toBeVisible();
  const row = page.locator('details').filter({ hasText: receipt.id.slice(0, 8).toUpperCase() });
  await row.locator('summary').click();
  await expect(row).toContainText('ROLL · -2');
  await expect(row).toContainText('$9.98');
  await post(page, 'sales', order);
  await goto(page, 'Inventory');
  await goto(page, 'Pilot');
  await button(page, 'Rollback').click();
  await expect(page.getByText('Stale', { exact: true })).toBeVisible();
  await button(page, 'Rehearse rollback').click();
  await save(page, 'Run rehearsal');
  await expect(page.locator('.ccEntry')).toHaveCount(2);
  await expect(page.getByText('Reconciled', { exact: true })).toBeVisible();
});

test('a new retailer has a linked setup checklist and its own first completed sale', async ({
  page,
}) => {
  await newStore(page);
  await button(page, 'View setup steps').click();
  await expect(page.getByRole('progressbar', { name: 'First sale steps' })).toHaveAttribute(
    'value',
    '1',
  );
  await expect(page.getByText('Optional', { exact: true })).toBeVisible();
  await button(page, 'Add a product · To do · Open Inventory').click();
  await expect(page.getByText('Your catalog is empty')).toBeVisible();
  const { skuId, locationId } = await addTestStock(page, 'SETUP');
  await goto(page, 'Setup');
  await expect(page.getByText('3 of 4 done')).toBeVisible();
  await button(page, 'Finish a test sale · To do · Open Register').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Register' })).toBeVisible();
  await post(page, 'sales', { locationId, items: [{ skuId, quantity: 1 }] });
  await goto(page, 'Setup');
  await expect(page.getByText('4 of 4 done')).toBeVisible();
  await button(page, 'Add a teammate · To do · Open Team').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Team' })).toBeVisible();
});
async function openPlan(page: Page) {
  await goto(page, 'Setup');
  await button(page, 'Test subscription').click();
  await expect(page.getByRole('heading', { name: 'Monthly plan' })).toBeVisible();
}
async function beginPlan(page: Page) {
  await newStore(page);
  await openPlan(page);
  const field = page.getByLabel('Test amount per month (USD)');
  await field.fill('0.00');
  await expect(button(page, 'Review amount')).toBeDisabled();
  await field.fill('27.51');
  await button(page, 'Review amount').click();
  await expect(dialog(page)).toContainText('$27.51 per month');
  await expect(dialog(page)).toContainText('No charge will be made.');
  await save(page, 'Activate test plan');
  await expect(page.getByText('Active', { exact: true })).toBeVisible();
}
test('owner can inspect amount, retry the original invoice and retain an unpaid month after cancellation', async ({
  page,
}) => {
  await beginPlan(page);
  await button(page, 'Simulate decline').click();
  await save(page, 'Confirm decline');
  await expect(page.getByText('Past due', { exact: true })).toBeVisible();
  const invoices = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Test invoices' }) });
  await expect(invoices.locator('details')).toHaveCount(2);
  const latest = invoices.locator('details').first();
  await latest.locator('summary').click();
  const id = await latest.locator('.ccReference').innerText();
  await button(page, 'Retry invoice').click();
  await save(page, 'Confirm retry');
  await expect(page.getByText('Retry paid')).toBeVisible();
  await expect(invoices.locator('details')).toHaveCount(2);
  await expect(latest.locator('.ccReference')).toHaveText(id);
  await button(page, 'Renew one month').click();
  await save(page, 'Confirm renewal');
  await expect(invoices.locator('details')).toHaveCount(3);
  await button(page, 'Simulate decline').click();
  await save(page, 'Confirm decline');
  await expect(invoices.locator('details')).toHaveCount(4);
  await button(page, 'Cancel test plan').click();
  await expect(dialog(page)).toContainText('Month 4 will remain unpaid');
  await save(page, 'Confirm cancellation');
  await expect(page.getByText(/The simulation has ended/)).toBeVisible();
  await expect(button(page, 'Retry invoice')).toHaveCount(0);
  await expect(latest).toContainText('unpaid');
  await goto(page, 'Reports');
  await expect(button(page, 'Export records')).toBeVisible();
  await page.reload();
  await openPlan(page);
  await expect(page.getByText(/The simulation has ended/)).toBeVisible();
  await expect(invoices.locator('details')).toHaveCount(4);
});
test('another tab canceling the simulation prevents a stale renewal', async ({ page, context }) => {
  await beginPlan(page);
  await button(page, 'Renew one month').click();
  const second = await context.newPage();
  try {
    await second.goto('/');
    await openPlan(second);
    await button(second, 'Cancel test plan').click();
    await save(second, 'Confirm cancellation');
    await expect(second.getByText(/The simulation has ended/)).toBeVisible();
    await save(page, 'Confirm renewal');
    await expect(dialog(page)).toContainText('The test plan changed.');
    await save(page, 'Go back');
    await expect(page.getByText(/The simulation has ended/)).toBeVisible();
    await expect(page.getByText('Month 2')).toHaveCount(0);
  } finally {
    await second.close();
  }
});

async function withDelayedReply(
  page: Page,
  resource: string,
  submit: string,
  inspect: () => Promise<void>,
) {
  let reply!: () => void, received!: () => void;
  const pause = new Promise<void>((resolve) => {
    reply = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    received = resolve;
  });
  await page.route(
    '**/api/imports/' + resource,
    async (route) => {
      const response = await route.fetch();
      received();
      await pause;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  try {
    await button(page, submit).click();
    await ready;
    await inspect();
  } finally {
    reply();
  }
}
test('a delayed import cannot replace a newer review or accept edits while applying', async ({
  page,
}) => {
  await newStore(page);
  await goto(page, 'Imports');
  await button(page, 'Use sample').click();
  await button(page, 'Preview import').click();
  await page.getByLabel('Use source for PRISM-BX').selectOption('Shopify');
  const note = page.getByLabel('Reason for PRISM-BX');
  await note.fill('Checked once');
  await withDelayedReply(page, 'review', 'Review opening stock', async () => {
    expect.soft(await button(page, 'Change file').isDisabled()).toBe(true);
    expect.soft(await note.isDisabled()).toBe(true);
  });
  await expect(page.getByText(/40 units across 3 SKUs/)).toBeVisible();
  await page.getByLabel('I checked the location and counts').check();
  await withDelayedReply(page, 'apply', 'Apply opening stock', async () => {
    expect.soft(await button(page, 'Edit choices').isDisabled()).toBe(true);
    expect.soft(await button(page, 'Apply opening stock').isDisabled()).toBe(true);
  });
  await expect(page.locator('summary').filter({ hasText: 'View decisions' })).toHaveCount(1);
  await goto(page, 'Reports');
  await button(page, 'Stock value').click();
  await expect(page.locator('.stat').filter({ hasText: 'On hand' })).toContainText('40');
});
test('a delayed refresh keeps each report and pilot comparison on the time zone of its own data', async ({
  page,
}) => {
  await newStore(page);
  const { retailer } = await (await page.request.get('/api/workspace')).json();
  const heading = page.locator('.heading p');
  for (const [view, resource] of [
    ['Reports', 'reports'],
    ['Pilot', 'pilot'],
  ] as const) {
    await goto(page, view);
    await expect(
      view === 'Reports' ? page.getByLabel('From date') : page.getByLabel('Business day'),
    ).toBeVisible();
    await expect(heading).toContainText(retailer.timezone);
    const next = retailer.timezone === 'UTC' ? 'America/Chicago' : 'UTC';
    const updated = await page.request.patch('/api/retailer', {
      headers: { 'x-card-action': '1' },
      data: { name: retailer.name, timezone: next },
    });
    expect(updated.ok()).toBe(true);
    let respond!: () => void, fetched!: () => void;
    const pause = new Promise<void>((resolve) => {
      respond = resolve;
    });
    const received = new Promise<void>((resolve) => {
      fetched = resolve;
    });
    await page.route(
      '**/api/' + resource + '?*',
      async (route) => {
        const result = await route.fetch();
        fetched();
        await pause;
        await route.fulfill({ response: result });
      },
      { times: 1 },
    );
    try {
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await received;
      expect.soft(await heading.innerText()).toContain(retailer.timezone);
    } finally {
      respond();
    }
    await expect(heading).toContainText(next);
    retailer.timezone = next;
  }
});

test('a prior receipt is visible as incomplete on the report and unresolved at close', async ({
  page,
}) => {
  const { skuId, locationId } = await provision(page, 'PREVIOUS', 499, 3);
  const workspace = await (await page.request.get('/api/workspace')).json();
  const { selected: day, timezone } = await (
    await page.request.get('/api/pilot?locationId=' + locationId)
  ).json();
  await previousReceipt(workspace, skuId, day);
  await post(page, 'pilot/comparisons', {
    locationId,
    day,
    source: 'Lightspeed',
    timezone,
    orders: 0,
    taxCents: '0',
    netCents: '0',
    reference: 'OLD',
  });
  await goto(page, 'Reports');
  await page.getByLabel('From date').fill(day);
  await page.getByLabel('To date').fill(day);
  await button(page, 'Apply dates').click();
  const alert = page.getByRole('alert').filter({ hasText: 'Incomplete payment history' });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(day + ' · 1 older receipt');
  await expect(alert).toContainText('$4.99 face value');
  await expect(page.locator('.stat').filter({ hasText: 'Net collected' })).toContainText('$0.00');
  await button(page, 'Today').click();
  await expect(alert).toHaveCount(0);
  await goto(page, 'Pilot');
  const daily = page
    .locator('section.card')
    .filter({ has: page.getByRole('heading', { name: 'Lightspeed' }) });
  await expect(daily.getByText('Unresolved', { exact: true })).toBeVisible();
  await expect(daily.getByRole('alert')).toContainText('1 older receipt without a payment journal');
  await button(page, '30-day review').click();
  await expect(page.locator('button.ccCalendar').filter({ hasText: day })).toContainText('Unresolved');
  await expect(page.getByText(/without payment journals/)).toBeVisible();
});
