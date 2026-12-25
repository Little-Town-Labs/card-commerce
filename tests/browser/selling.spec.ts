import { test, expect, type Page } from '@playwright/test';
import { goto, button, dialog, save, workspaceChecks } from './workspace.ts';
import { provision, openTill } from './inventory-setup.ts';
workspaceChecks();

test('manage channel overrides and promotion while protecting cashier costs', async ({ page }) => {
  await provision(page, 'PROMO-1');
  await goto(page, 'Pricing');
  const edit = button(page, 'Edit pricing for PROMO-1');
  await page.getByLabel('Price channel').selectOption('web');
  await edit.click();
  await page.getByLabel('Channel price (USD)').fill('4.75');
  await page.getByLabel('Standard cost (USD)').fill('1.25');
  await save(page, 'Save pricing');
  await expect(dialog(page)).toHaveCount(0);
  await expect(edit).toContainText('$4.75');
  await expect(edit).toContainText('$1.25');
  await page.getByLabel('Price channel').selectOption('counter');
  await edit.click();
  await page.getByLabel('Discount (%)').fill('10');
  await expect(dialog(page)).toContainText('$4.49');
  await save(page, 'Save pricing');
  await expect(edit).toContainText('$4.49');
  await goto(page, 'Register');
  await expect(page.getByRole('button', { name: /Add Starlight/ })).toContainText('$4.49');
  await expect(page.getByText('$1.25')).toHaveCount(0);
});

test('decline, cash change, receipt and partial return all agree with the ledger', async ({ page }) => {
  await provision(page, 'RETURN-01');
  await goto(page, 'Settings');
  await button(page, 'Edit test tax').click();
  await page.getByLabel('Tax rate (%)').fill('8');
  await save(page, 'Save test rate');
  await expect(dialog(page)).toHaveCount(0);
  await goto(page, 'Register');
  const add = page.getByRole('button', { name: /Add Starlight/ });
  await add.click();
  await add.click();
  await button(page, 'Checkout').click();
  await expect(dialog(page)).toContainText('$10.78');
  await save(page, 'Test card');
  await page.getByLabel('Simulated response').selectOption('decline');
  await save(page, 'Confirm test sale');
  await expect(dialog(page)).toContainText('Test card declined');
  await save(page, 'Test cash');
  await page.getByLabel('Cash received (USD)').fill('12');
  await expect(dialog(page)).toContainText('$1.22');
  await save(page, 'Confirm test sale');
  await expect(dialog(page)).toContainText('Test receipt');
  await expect(dialog(page)).toContainText('$1.22');
  await save(page, 'Done');
  await goto(page, 'Orders');
  await button(page, 'Declines').click();
  await expect(page.getByText('Declined test card')).toBeVisible();
  await button(page, 'Orders').last().click();
  const order = page.getByRole('button', { name: /View order/ });
  await order.click();
  await save(page, 'Record return');
  await page.getByLabel('Units of RETURN-01').fill('1');
  await page.getByLabel('Inventory decision').selectOption('restock');
  await page.getByLabel('Reason').fill('Unopened');
  await save(page, 'Record test refund');
  await expect(dialog(page)).toHaveCount(0);
  await expect(order).toContainText('partial refund');
  await order.click();
  await expect(dialog(page)).toContainText('$5.39');
  await save(page, 'Done');
  await goto(page, 'Stock history');
  await button(page, 'Reconcile').click();
  await expect(page.getByText('All location balances match their ledgers.')).toBeVisible();
});

test('cash, browser outage and offline reload, automatic synchronization and count', async ({
  page,
  context,
}) => {
  await openTill(page);
  await context.setOffline(true);
  try {
    await expect(page.getByText('Offline', { exact: true })).toBeVisible();
    const scan = page.getByLabel('Scan issued stock');
    await scan.fill('REG-1');
    await scan.press('Enter');
    await button(page, 'Add issued REG-1').click();
    await page.getByLabel('Cash received (USD)').fill('10');
    await button(page, 'Record test cash').click();
    await expect(page.getByText('1 unsent', { exact: true })).toBeVisible();
    await expect(page.getByText(/Change \$0.02/)).toBeVisible();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(button(page, 'Add issued REG-1')).toContainText('1 left');
    await expect(page.getByText('1 unsent', { exact: true })).toBeVisible();
    await button(page, 'Add issued REG-1').click();
    await button(page, 'Add issued REG-1').click();
    await expect(page.getByRole('alert').filter({ hasText: 'Quantity exceeds' })).toBeVisible();
    await button(page, 'Clear').click();
  } finally {
    await context.setOffline(false);
  }
  await expect(page.getByText('0 unsent', { exact: true })).toBeVisible();
  await button(page, 'Close shift').click();
  await page.getByLabel('Counted cash (USD)').fill('59.98');
  await button(page, 'Confirm count & close').click();
  await expect(page.getByText('Shift closed')).toBeVisible();
  await expect(page.getByText('$0.00', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Return to workspace' }).click();
  await goto(page, 'Orders');
  await expect(page.getByRole('button', { name: /View order/ })).toHaveCount(1);
  await expect(page.getByText('$9.98', { exact: true })).toBeVisible();
});
test('a pending offline card is declined and replaced with cash by a manager', async ({
  page,
  context,
}) => {
  await openTill(page, true);
  await context.setOffline(true);
  try {
    await button(page, 'Add issued REG-1').click();
    await page.getByLabel('Simulate pending card').check();
    await button(page, 'Record pending test card').click();
    await expect(page.getByText('1 unsent', { exact: true })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect(page.getByText('0 unsent', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Workspace' }).click();
  await goto(page, 'Orders');
  const order = page.getByRole('button', { name: /View order/ });
  for (const [state, choice] of [
    ['pending', 'decline'],
    ['declined', 'replace-cash'],
  ] as const) {
    await expect(order).toContainText(state);
    await order.click();
    await expect(button(page, 'Record return')).toHaveCount(0);
    await page.getByLabel('Reader simulation').selectOption(choice);
    await save(page, 'Update test payment');
    await expect(dialog(page)).toHaveCount(0);
  }
  await expect(order).toContainText('paid');
  await goto(page, 'Register');
  await page.getByRole('link', { name: 'Resume shift' }).click();
  await button(page, 'Close shift').click();
  await expect(page.getByText(/Expected \$54.99/)).toBeVisible();
  await page.getByLabel('Counted cash (USD)').fill('54.99');
  await button(page, 'Confirm count & close').click();
  await expect(page.getByText('Shift closed')).toBeVisible();
});

async function publicShop(page: Page) {
  const item = await provision(page, 'WEB-1');
  await goto(page, 'Storefront');
  await page.getByLabel('Storefront name').fill('Daylight Cards');
  const slug = 'daylight-' + crypto.randomUUID();
  await page.getByLabel('Local shop address').fill(slug);
  await page.getByLabel('Color theme').selectOption('ocean');
  await page.getByLabel('Show WEB-1').check();
  await page.getByLabel('Enable local preview').check();
  await button(page, 'Save storefront').click();
  await expect(page.getByRole('link', { name: 'Open shop' })).toHaveAttribute('href', '/shop/' + slug);
  const browser = page.context().browser()!;
  const guests = await browser.newContext({ viewport: page.viewportSize()! });
  const guest = await guests.newPage();
  const errors: string[] = [];
  guest.on('pageerror', (e) => errors.push(e.message));
  await guest.goto(new URL('/shop/' + slug, page.url()).toString());
  await expect(guest.getByText('Daylight Cards', { exact: true })).toBeVisible();
  expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  return { ...item, guest, errors };
}
test('a guest order survives a lost response and stays visible to its original shopper', async ({
  page,
}) => {
  const { guest, errors } = await publicShop(page);
  try {
    await guest.getByLabel('Search the shop').fill('STAr');
    await button(guest, 'Add WEB-1').click();
    await button(guest, 'Increase WEB-1').click();
    await save(guest, 'Checkout');
    await save(guest, 'US shipping');
    await expect(dialog(guest)).toContainText('$15.93');
    await guest.route(
      '**/checkout',
      async (route) => {
        const committed = await route.fetch();
        expect(committed.ok()).toBe(true);
        await route.abort('failed');
      },
      { times: 1 },
    );
    await save(guest, 'Place test order');
    await expect(dialog(guest)).toContainText('Connection interrupted');
    await guest.reload();
    await save(guest, 'Retry confirmation');
    await expect(dialog(guest)).toContainText('Test order #');
    await expect(dialog(guest)).toContainText('$15.93');
    await guest.reload();
    await button(guest, 'My order').click();
    await expect(dialog(guest)).toContainText('Received');
    await goto(page, 'Orders');
    const order = page.getByRole('button', { name: /View order/ });
    await expect(order).toHaveCount(1);
    await expect(order).toContainText('Alex Sample');
    await expect(order).toContainText('Shipping');
    await expect(order).toContainText('$15.93');
    await page.getByLabel('Fulfillment filter').selectOption('open');
    await order.click();
    await save(page, 'Packing list');
    await expect(dialog(page)).toContainText('2 to pack');
    await save(page, 'Close');
    await order.click();
    await save(page, 'Prepare items');
    await page.getByLabel('Units of WEB-1').fill('1');
    await save(page, 'Confirm preparation');
    await expect(order).toContainText('Preparing');
    await order.click();
    await save(page, 'Record shipment');
    await page.getByLabel('Units of WEB-1').fill('1');
    await page.getByLabel('Test tracking number').fill('TEST-101');
    await save(page, 'Confirm shipment');
    await expect(order).toContainText('Partially shipped');
    await save(guest, 'Refresh status');
    await expect(dialog(guest)).toContainText('Test carrier · TEST-101');
    await order.click();
    await save(page, 'Cancel units');
    await page.getByLabel('Units of WEB-1').fill('1');
    await page.getByLabel('Cancellation reason').fill('Test order adjustment');
    await save(page, 'Cancel & refund');
    await expect(order).toHaveCount(0);
    await page.getByLabel('Fulfillment filter').selectOption('shipping');
    await expect(order).toContainText('partial refund');
    await save(guest, 'Refresh status');
    await expect(dialog(guest)).toContainText('Shipped');
    await expect(dialog(guest)).toContainText('1 canceled');
    await expect(dialog(guest)).toContainText('$10.94');
    expect(errors).toEqual([]);
  } finally {
    await guest.context().close();
  }
});

test('pickup progresses from paid to ready to collected without a shipping action', async ({ page }) => {
  const { guest, errors } = await publicShop(page);
  try {
    await button(guest, 'Add WEB-1').click();
    await save(guest, 'Checkout');
    await save(guest, 'Place test order');
    await expect(dialog(guest)).toContainText('Received');
    await goto(page, 'Orders');
    await page.getByLabel('Fulfillment filter').selectOption('pickup');
    const order = page.getByRole('button', { name: /View order/ });
    for (const [action, label, state] of [
      ['Prepare items', 'Confirm preparation', 'Ready for pickup'],
      ['Collect pickup', 'Confirm collection', 'Collected'],
    ] as const) {
      await order.click();
      await expect(button(page, 'Record shipment')).toHaveCount(0);
      await save(page, action);
      await page.getByLabel('Units of WEB-1').fill('1');
      await save(page, label);
      await expect(order).toContainText(state);
      await save(guest, 'Refresh status');
      await expect(dialog(guest)).toContainText(state);
    }
    expect(errors).toEqual([]);
  } finally {
    await guest.context().close();
  }
});

test('two tabs cannot spend the same offline allocation twice', async ({ page, context }) => {
  await openTill(page);
  const other = await context.newPage();
  try {
    await other.goto('/till');
    const tabs = [page, other];
    await Promise.all(
      tabs.map(async (p) => {
        await expect(p.getByText(/Offline reload ready/)).toBeVisible();
        await button(p, 'Add issued REG-1').click();
        await button(p, 'Add issued REG-1').click();
      }),
    );
    await context.setOffline(true);
    await Promise.all(tabs.map((p) => expect(p.getByText('Offline', { exact: true })).toBeVisible()));
    await Promise.all(tabs.map((p) => button(p, 'Record test cash').click()));
    await Promise.all(tabs.map((p) => expect(p.getByText('1 unsent', { exact: true })).toBeVisible()));
    await expect
      .poll(async () =>
        (
          await Promise.all(
            tabs.map((p) => p.getByText(/Insufficient stock issued|Sync earlier receipts/).count()),
          )
        ).reduce((a, b) => a + b),
      )
      .toBe(1);
    await context.setOffline(false);
    await Promise.all(tabs.map((p) => expect(p.getByText('0 unsent', { exact: true })).toBeVisible()));
    await page.getByRole('link', { name: 'Workspace' }).click();
    await goto(page, 'Orders');
    await expect(page.getByRole('button', { name: /View order/ })).toHaveCount(1);
  } finally {
    await context.setOffline(false);
    await other.close();
  }
});

test('register proof survives lost opening and workspace conflict on retry', async ({ page }) => {
  await provision(page, 'OPEN-1', 499, 3);
  await goto(page, 'Register');
  await button(page, 'Open register').click();
  await page.getByLabel('Opening cash (USD)').fill('50');
  await page.getByLabel('Allocate OPEN-1').fill('3');
  await page.route(
    '**/api/register/open',
    async (route) => {
      const committed = await route.fetch();
      expect(committed.ok()).toBe(true);
      await route.abort('failed');
    },
    { times: 1 },
  );
  await save(page, 'Issue stock & open');
  await expect(dialog(page).getByRole('alert')).toBeVisible();
  await page.reload();
  await goto(page, 'Register');
  await page.route(
    '**/api/register/open',
    (route) =>
      route.fulfill({ status: 409, json: { message: 'The active workspace changed. Please refresh.' } }),
    { times: 1 },
  );
  await button(page, 'Resume opening').click();
  await expect(page.getByText('The active workspace changed. Please refresh.')).toBeVisible();
  await page.reload();
  await goto(page, 'Register');
  await button(page, 'Resume opening').click();
  await expect(page).toHaveURL(/\/till$/);
  await expect(button(page, 'Add issued OPEN-1')).toContainText('3 left');
});

test('free pickup units remain fulfillable and returnable after the paid unit is canceled', async ({
  page,
}) => {
  const { guest, errors, locationId } = await publicShop(page);
  try {
    const api = page.request;
    const headers = { 'x-card-action': '1', 'idempotency-key': crypto.randomUUID() };
    const res = await api.post('/api/products', {
      headers,
      data: {
        name: 'Sample promo',
        collection: 'Nova',
        kind: 'pack',
        variant: 'Standard',
        art: 'Violet',
        code: 'FREE-1',
        barcode: null,
        priceCents: 0,
      },
    });
    expect(res.ok()).toBe(true);
    const free = (await res.json()).id;
    expect(
      (
        await api.post('/api/stock', {
          headers: { ...headers, 'idempotency-key': crypto.randomUUID() },
          data: { locationId, skuId: free, quantity: 3, action: 'receive' },
        })
      ).ok(),
    ).toBe(true);
    await page.reload();
    await goto(page, 'Storefront');
    await page.getByLabel('Show FREE-1').check();
    await expect(page.getByLabel('Show WEB-1')).toBeChecked();
    await button(page, 'Save storefront').click();
    await expect(page.getByText('Storefront saved')).toBeVisible();
    await guest.reload();
    await button(guest, 'Add WEB-1').click();
    await guest.keyboard.press('Escape');
    await button(guest, 'Add FREE-1').click();
    await button(guest, 'Increase FREE-1').click();
    await save(guest, 'Checkout');
    await save(guest, 'Place test order');
    await expect(dialog(guest)).toContainText('Received');
    await goto(page, 'Orders');
    const order = page.getByRole('button', { name: /View order/ });
    await order.click();
    await save(page, 'Cancel units');
    await page.getByLabel('Units of WEB-1').fill('1');
    await page.getByLabel('Cancellation reason').fill('Example');
    await save(page, 'Cancel & refund');
    await expect(order).toContainText('refunded');
    for (const [action, confirm, status] of [
      ['Prepare items', 'Confirm preparation', 'Ready for pickup'],
      ['Collect pickup', 'Confirm collection', 'Collected'],
    ] as const) {
      await order.click();
      await save(page, action);
      await page.getByLabel('Units of FREE-1').fill('2');
      await save(page, confirm);
      await expect(order).toContainText(status);
    }
    for (let index = 1; index <= 2; index++) {
      await order.click();
      await save(page, 'Record return');
      await page.getByLabel('Units of FREE-1').fill('1');
      await page.getByLabel('Inventory decision').selectOption('restock');
      await page.getByLabel('Reason').fill('Test');
      await save(page, 'Record test refund');
      await expect(dialog(page)).toHaveCount(0);
      await save(guest, 'Refresh status');
      await expect(dialog(guest)).toContainText(index + ' returned');
    }
    await expect(order).toContainText('Returned');
    expect(errors).toEqual([]);
  } finally {
    await guest.context().close();
  }
});

test('counter checkout retains the original sale and tender across dismissal and reload', async ({
  page,
}) => {
  await provision(page, 'PENDING-1');
  await goto(page, 'Register');
  await page.getByRole('button', { name: /Add Starlight/ }).click();
  await button(page, 'Checkout').click();
  await page.getByLabel('Cash received (USD)').fill('8');
  await page.route(
    '**/api/sales',
    async (route) => {
      const stored = await route.fetch();
      expect(stored.ok()).toBe(true);
      await route.abort('failed');
    },
    { times: 1 },
  );
  await save(page, 'Confirm test sale');
  await expect(dialog(page)).toContainText('Check the original sale');
  await page.keyboard.press('Escape');
  await button(page, 'Resume checkout').click();
  await expect(dialog(page)).toContainText('$8.00');
  await page.reload();
  await goto(page, 'Register');
  await button(page, 'Resume checkout').click();
  await save(page, 'Check the original sale');
  await expect(dialog(page)).toContainText('Test receipt');
  await expect(dialog(page)).toContainText('$3.01');
  await save(page, 'Done');
  await goto(page, 'Orders');
  await expect(page.getByRole('button', { name: /View order/ })).toHaveCount(1);
});
test('a stale guest tab cannot overwrite an unresolved or completed checkout proof', async ({
  page,
}) => {
  const { guest } = await publicShop(page);
  const other = await guest.context().newPage();
  other.setDefaultTimeout(4000);
  guest.setDefaultTimeout(4000);
  try {
    // Register before the app listens. Model a background tab with delayed notifications.
    await other.addInitScript(() =>
      window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true),
    );
    await other.goto(guest.url());
    await expect(button(other, 'Add WEB-1')).toBeVisible();
    await button(guest, 'Add WEB-1').click();
    await save(guest, 'Checkout');
    await guest.route(
      '**/checkout',
      async (route) => {
        const stored = await route.fetch();
        expect(stored.ok()).toBe(true);
        await route.abort('failed');
      },
      { times: 1 },
    );
    await save(guest, 'Place test order');
    await expect(dialog(guest)).toContainText('Connection interrupted');
    await button(other, 'Add WEB-1').click();
    await expect(dialog(other)).toContainText('awaiting confirmation');
    await guest.reload();
    await save(guest, 'Retry confirmation');
    await expect(dialog(guest)).toContainText('Test order #');
    await expect(button(other, 'Retry confirmation')).toBeVisible();
    await save(other, 'Retry confirmation');
    await expect(dialog(other)).toContainText('Test order #');
    await other.reload();
    await button(other, 'My order').click();
    await expect(dialog(other)).toContainText('Test order #');
    await goto(page, 'Orders');
    await expect(page.getByRole('button', { name: /View order/ })).toHaveCount(1);
  } finally {
    await other.close();
    await guest.context().close();
  }
});

test('a definitive cashier rejection locks the offline register without erasing a ticket', async ({
  page,
  browser,
}) => {
  await provision(page, 'DENY-1', 499, 3);
  const headers = { 'x-card-action': '1' };
  const invite = await page.request.post('/api/invitations', {
    headers,
    data: { name: 'Test Clerk', email: 'clerk@example.test', role: 'cashier' },
  });
  expect(invite.ok()).toBe(true);
  const context = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: page.viewportSize()!,
  });
  try {
    const accept = await context.request.post('/api/invitations/accept', {
      headers,
      data: await invite.json(),
    });
    expect(accept.ok()).toBe(true);
    const { member } = await (await context.request.get('/api/workspace')).json();
    const till = await context.newPage();
    await till.goto('/');
    await goto(till, 'Register');
    await button(till, 'Open register').click();
    await till.getByLabel('Allocate DENY-1').fill('3');
    await save(till, 'Issue stock & open');
    await expect(till.getByText(/Offline reload ready/)).toBeVisible();
    await context.setOffline(true);
    await button(till, 'Add issued DENY-1').click();
    await button(till, 'Record test cash').click();
    await expect(till.getByText('1 unsent', { exact: true })).toBeVisible();
    const disable = await page.request.patch('/api/members/' + member.id, {
      headers,
      data: { disable: true },
    });
    expect(disable.ok()).toBe(true);
    await context.setOffline(false);
    await expect(till.getByRole('heading', { name: 'Sales locked' })).toBeVisible();
    await expect(button(till, 'Record test cash')).toHaveCount(0);
    await context.setOffline(true);
    await till.reload({ waitUntil: 'domcontentloaded' });
    await expect(till.getByRole('heading', { name: 'Sales locked' })).toBeVisible();
    await expect(till.getByText('1 unsent', { exact: true })).toBeVisible();
    const { items, receipts } = await (await page.request.get('/api/workspace')).json();
    expect(items[0].reserved).toBe(3);
    expect(receipts.length).toBe(0);
  } finally {
    await context.close();
  }
});

test('a second register tab cannot carry items or cash into a new shift', async ({ page, context }) => {
  await openTill(page);
  const other = await context.newPage();
  const errors: string[] = [];
  other.on('pageerror', (e) => errors.push(e.message));
  try {
    await other.goto('/till');
    await button(other, 'Add issued REG-1').click();
    await other.getByLabel('Cash received (USD)').fill('100');
    await button(page, 'Close shift').click();
    await page.getByLabel('Counted cash (USD)').fill('50');
    await button(page, 'Confirm count & close').click();
    await expect(other.getByText('Shift closed')).toBeVisible();
    const api = page.request;
    const headers = { 'x-card-action': '1' };
    const { locationId } = await (await api.get('/api/workspace')).json();
    const prod = await api.post('/api/products', {
      headers,
      data: {
        name: 'Sky',
        collection: 'Nova',
        kind: 'pack',
        variant: 'Standard',
        art: 'Violet',
        code: 'REG-2',
        barcode: null,
        priceCents: 799,
      },
    });
    const { id: skuId } = await prod.json();
    const res = await api.post('/api/stock', {
      headers: { ...headers, 'idempotency-key': crypto.randomUUID() },
      data: { locationId, skuId, quantity: 2, action: 'receive' },
    });
    expect(res.ok()).toBe(true);
    await page.getByRole('link', { name: 'Return to workspace' }).click();
    await goto(page, 'Register');
    await button(page, 'Open register').click();
    await page.getByLabel('Allocate REG-2').fill('1');
    await save(page, 'Issue stock & open');
    await expect(button(other, 'Add issued REG-2')).toBeVisible();
    await expect(other.getByText('Scan a barcode or select an issued product.')).toBeVisible();
    await expect(other.getByLabel('Cash received (USD)')).toHaveValue('');
    expect(errors).toEqual([]);
  } finally {
    await other.close();
  }
});

test('an owner return code reopens the same cashier journal and clears a session lock safely', async ({
  page,
  browser,
}) => {
  await provision(page, 'RETURN-REG', 499, 2);
  const headers = { 'x-card-action': '1' };
  const invite = await page.request.post('/api/invitations', {
    headers,
    data: { name: 'Kai Sample', email: 'kai@example.test', role: 'cashier' },
  });
  expect(invite.ok()).toBe(true);
  const context = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: page.viewportSize()!,
  });
  try {
    expect(
      (
        await context.request.post('/api/invitations/accept', { headers, data: await invite.json() })
      ).ok(),
    ).toBe(true);
    const till = await context.newPage();
    await till.goto('/');
    await goto(till, 'Register');
    await button(till, 'Open register').click();
    await till.getByLabel('Allocate RETURN-REG').fill('2');
    await save(till, 'Issue stock & open');
    await expect(till.getByText(/Offline reload ready/)).toBeVisible();
    await context.setOffline(true);
    await button(till, 'Add issued RETURN-REG').click();
    await button(till, 'Record test cash').click();
    await expect(till.getByText('1 unsent', { exact: true })).toBeVisible();
    await context.clearCookies();
    await context.setOffline(false);
    await expect(till.getByRole('heading', { name: 'Sales locked' })).toBeVisible();
    await page.reload();
    await goto(page, 'Team');
    await button(page, 'Manage Kai Sample').click();
    await save(page, 'Issue return code');
    await expect(dialog(page)).toContainText('15 minutes');
    const code = await page.getByLabel('Invitation code').inputValue();
    await save(page, 'Close');
    await till.getByRole('link', { name: 'Workspace' }).click();
    await till.getByText('Use a local invitation code').click();
    await till.getByLabel('Invitation code').fill(code);
    await button(till, 'Accept invitation').click();
    await goto(till, 'Register');
    await till.getByRole('link', { name: 'Resume shift' }).click();
    await expect(till.getByText('0 unsent', { exact: true })).toBeVisible();
    await expect(button(till, 'Add issued RETURN-REG')).toContainText('1 left');
    await button(till, 'Close shift').click();
    await till.getByLabel('Counted cash (USD)').fill('4.99');
    await button(till, 'Confirm count & close').click();
    await expect(till.getByText('Shift closed')).toBeVisible();
    const { items, receipts } = await (await page.request.get('/api/workspace')).json();
    expect(items[0].available).toBe(1);
    expect(receipts).toHaveLength(1);
  } finally {
    await context.close();
  }
});

test('returning one of two free items does not block the remaining return', async ({ page }) => {
  await provision(page, 'FREE-POS', 0, 2);
  await goto(page, 'Register');
  const add = page.getByRole('button', { name: /Add Starlight/ });
  await add.click();
  await add.click();
  await button(page, 'Checkout').click();
  await save(page, 'Confirm test sale');
  await expect(dialog(page)).toContainText('Test receipt');
  await save(page, 'Done');
  await goto(page, 'Orders');
  const order = page.getByRole('button', { name: /View order/ });
  for (let i = 0; i < 2; i++) {
    await order.click();
    await save(page, 'Record return');
    await page.getByLabel('Units of FREE-POS').fill('1');
    await page.getByLabel('Inventory decision').selectOption('restock');
    await page.getByLabel('Reason').fill('Free promo');
    await save(page, 'Record test refund');
    await expect(dialog(page)).toHaveCount(0);
    await expect(order).toContainText('refunded');
  }
  await expect(order).toContainText('Returned');
  const { items } = await (await page.request.get('/api/workspace')).json();
  expect(items[0].available).toBe(2);
});
