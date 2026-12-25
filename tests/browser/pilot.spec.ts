import { test, expect } from '@playwright/test';
import { menu, goto, button, dialog, save, newStore, workspaceChecks } from './workspace.ts';
workspaceChecks();
test('retailer setup, locations and local staff invitation', async ({ page }) => {
  await newStore(page);
  await goto(page, 'Settings');
  await button(page, 'Add location').click();
  await page.getByLabel('Location name').fill('West');
  await save(page, 'Add location');
  await expect(dialog(page)).toHaveCount(0);
  await page.getByLabel('Active location').selectOption({ label: 'West' });
  await expect(page.getByLabel('Active location').locator('option:checked')).toHaveText('West');
  await goto(page, 'Team');
  await button(page, 'Invite staff').click();
  await page.getByLabel('Full name').fill('Jamie Lake');
  await page.getByLabel('Email address').fill('jamie@example.test');
  await save(page, 'Create invitation');
  const code = await page.getByLabel('Invitation code').inputValue();
  await save(page, 'Close');
  await menu(page);
  await page.getByTitle('Demo profiles').click();
  await page.getByText('Use a local invitation code').click();
  await page.getByLabel('Invitation code').fill(code);
  await save(page, 'Accept invitation');
  await expect(dialog(page)).toHaveCount(0);
  await menu(page);
  await expect(page.getByText('Jamie Lake')).toBeVisible();
  await expect(button(page, 'Team')).toHaveCount(0);
});

test('catalog creation, scanner lookup, variants, price changes and empty results', async ({ page }) => {
  await newStore(page);
  await goto(page, 'Inventory');
  await button(page, 'Add product').click();
  await page.getByLabel('Product name').fill('Solar Fields');
  await page.getByLabel('Collection').fill('Summit');
  await page.getByLabel('Product type').selectOption('box');
  await page.getByLabel('Price (USD)').fill('89.95');
  await page.getByLabel('SKU', { exact: true }).fill('TEST-01');
  await page.getByLabel('Barcode (optional)').fill('000099');
  await save(page, 'Add product');
  await expect(dialog(page)).toHaveCount(0);
  const input = page.getByLabel('Search inventory');
  await input.fill('000099');
  await input.press('Enter');
  await expect(dialog(page)).toContainText('$89.95');
  await save(page, 'Add variant');
  await page.getByLabel('Variant', { exact: true }).fill('Blue');
  await page.getByLabel('SKU', { exact: true }).fill('TEST-02');
  await save(page, 'Add variant');
  await expect(dialog(page)).toHaveCount(0);
  await input.fill('TEST-02');
  await input.press('Enter');
  await save(page, 'Edit product');
  await page.getByLabel('Price (USD)').fill('95.50');
  await save(page, 'Save changes');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText('$95.50').filter({ visible: true })).toBeVisible();
  await input.fill('nothing-here');
  await expect(page.getByText('No matching products')).toBeVisible();
  await button(page, 'Clear filters').click();
  await expect(page.getByText('$89.95').filter({ visible: true })).toBeVisible();
});

test('receive, transfer, reconcile and release a hold', async ({ page }) => {
  await button(page, 'Receive stock').click();
  const product = page.getByLabel('Product search');
  await product.fill('ARC-RFT-PK');
  await product.press('Enter');
  await expect(dialog(page)).toContainText('Astral Rift');
  await page.getByLabel('Quantity').fill('8');
  await page.getByLabel('Reference (optional)').fill('Test delivery');
  await save(page, 'Receive stock');
  await expect(dialog(page)).toHaveCount(0);
  const search = page.getByLabel('Search inventory');
  await search.fill('ARC-RFT-PK');
  await search.press('Enter');
  await save(page, 'Transfer');
  await page.getByLabel('Quantity').fill('5');
  await save(page, 'Transfer stock');
  await expect(dialog(page)).toHaveCount(0);
  await page.getByLabel('Active location').selectOption({ label: 'Warehouse' });
  await expect(page.getByLabel('Active location').locator('option:checked')).toHaveText('Warehouse');
  await goto(page, 'Stock history');
  await expect(page.getByText(/From Main store/).first()).toBeVisible();
  await button(page, 'Reconcile').click();
  await expect(page.getByText('All location balances match their ledgers.')).toBeVisible();
  await goto(page, 'Register');
  const scan = page.getByLabel('Scan at register');
  await scan.fill('ARC-RFT-PK');
  await scan.press('Enter');
  await button(page, 'Hold for 15 min').click();
  await expect(page.getByText('My holds')).toBeVisible();
  await button(page, 'Release').click();
  await expect(page.getByText('My holds')).toHaveCount(0);
});

test('break a sealed case, define a virtual kit and sell it alongside its component', async ({
  page,
}) => {
  const search = page.getByLabel('Search inventory');
  await search.fill('ARC-RFT-CS');
  await search.press('Enter');
  await save(page, 'Open package');
  await expect(dialog(page)).toContainText('+6 ARC-RFT-BX');
  await save(page, 'Confirm opening');
  await expect(dialog(page)).toHaveCount(0);
  await goto(page, 'Bundles');
  await button(page, 'Create bundle').click();
  const code = 'KIT-' + Date.now();
  await page.getByLabel('Bundle name').fill('Weekend kit');
  await page.getByLabel('Collection').fill('Arcana');
  await page.getByLabel('Price (USD)').fill('15.00');
  await page.getByLabel('SKU', { exact: true }).fill(code);
  const picker = page.getByLabel('Component search');
  await picker.fill('ARC-RFT-PK');
  await picker.press('Enter');
  await page.getByLabel('Units of ARC-RFT-PK').fill('3');
  await save(page, 'Add component');
  await picker.fill('ATL-SLV-MB');
  await picker.press('Enter');
  await save(page, 'Create bundle');
  await expect(dialog(page)).toHaveCount(0);
  await goto(page, 'Register');
  const scan = page.getByLabel('Scan at register');
  for (const item of [code, 'ARC-RFT-PK']) {
    await scan.fill(item);
    await scan.press('Enter');
  }
  await expect(page.getByText('$19.49')).toBeVisible();
  await button(page, 'Hold for 15 min').click();
  await button(page, 'Sell held items').click();
  await save(page, 'Confirm test sale');
  await expect(dialog(page)).toContainText('No payment collected.');
  await expect(dialog(page)).toContainText('$19.49');
  await save(page, 'Done');
  await goto(page, 'Orders');
  await button(page, 'Receipts').click();
  await expect(page.getByText('$19.49').first()).toBeVisible();
  await goto(page, 'Stock history');
  await button(page, 'Reconcile').click();
  await expect(page.getByText('All location balances match their ledgers.')).toBeVisible();
});

test('a delayed invitation cannot appear under a different retailer', async ({ page }) => {
  await goto(page, 'Team');
  await button(page, 'Invite staff').click();
  await page.getByLabel('Full name').fill('Fictional Invitee');
  await page.getByLabel('Email address').fill('stale-' + Date.now() + '@example.test');
  await page.route('**/api/invitations', async (route) => {
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    // Simulate a new local profile chosen in another tab before the first response arrives.
    const session = await page.request.post('/api/demo/session', {
      data: { profile: 'second' },
      headers: { 'x-card-action': '1' },
    });
    expect(session.ok()).toBe(true);
    await route.fulfill({ response });
  });
  await save(page, 'Create invitation');
  await expect(page.getByTitle('Switch retailer')).toContainText('Lantern Games');
  await expect(page.getByRole('heading', { name: 'Inventory', level: 1 })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByLabel('Invitation code')).toHaveCount(0);
});

test('scans require the entire identifier even when only one item matches', async ({ page }) => {
  await newStore(page);
  await button(page, 'Add product').click();
  await page.getByLabel('Product name').fill('Night Park');
  await page.getByLabel('Collection').fill('Glimmer');
  await page.getByLabel('Product type').selectOption('pack');
  await page.getByLabel('Price (USD)').fill('3.25');
  await page.getByLabel('SKU', { exact: true }).fill('TEST-NIGHT');
  await page.getByLabel('Barcode (optional)').fill('00018');
  await save(page, 'Add product');
  await expect(dialog(page)).toHaveCount(0);
  const lookup = page.getByLabel('Search inventory');
  await lookup.fill('18');
  await lookup.press('Enter');
  await expect(dialog(page)).toHaveCount(0);
  await button(page, 'Receive stock').click();
  const product = page.getByLabel('Product search');
  await product.fill('18');
  await product.press('Enter');
  await expect(product).toBeVisible();
  await product.fill('00018');
  await product.press('Enter');
  await page.getByLabel('Quantity').fill('2');
  await save(page, 'Receive stock');
  await expect(dialog(page)).toHaveCount(0);
  await goto(page, 'Register');
  const scan = page.getByLabel('Scan at register');
  for (const partial of ['', '18']) {
    await scan.fill(partial);
    await scan.press('Enter');
    await expect(page.getByText('Your basket is empty')).toBeVisible();
    await expect(page.getByText('Scan an exact code or select a result.')).toBeVisible();
  }
  await expect(page.getByText('TEST-NIGHT', { exact: false })).toBeVisible();
  await scan.fill('00018');
  await scan.press('Enter');
  await expect(page.getByText('Your basket is empty')).toHaveCount(0);
});
