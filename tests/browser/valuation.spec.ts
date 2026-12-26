import { test, expect } from '@playwright/test';
import { menu, button, newStore, workspaceChecks } from './workspace.ts';
import { Client } from '../support.ts';
import { seedValues } from '../valuation-fixture.ts';
workspaceChecks();
test('valuation drills into the exact single and preserves the filter', async ({ page }) => {
  await newStore(page);
  const owner = new Client(process.env.CARD_URL + '/api');
  owner.cookie = (await page.context().cookies()).map((c) => c.name + '=' + c.value).join('; ');
  await seedValues(owner, (await owner.workspace()).locationId);
  await menu(page);
  await button(page, 'Valuation').click();
  await expect(page.getByText('89 of 90 days', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Unrealized gain/ }).click();
  await expect(page.locator('button.valRow')).toHaveCount(1);
  await page.getByLabel('Filter by set').selectOption('OP12');
  await button(page, '30D').click();
  await page.locator('button.valRow').filter({ hasText: 'Horizon' }).click();
  await expect(page.getByText('Market price history')).toBeVisible();
  await expect(page.getByText('Other printings')).toBeVisible();
  await expect(button(page, '30D')).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await button(page, 'Inventory valuation').click();
  await expect(page.getByLabel('Filter by set')).toHaveValue('OP12');
  await expect(page.getByText('30 of 30 days', { exact: false })).toBeVisible();
  await page.getByLabel('Filter by set').selectOption('OP13');
  await page.locator('button.valRow').filter({ hasText: 'DON!!' }).click();
  await expect(page.getByText('No complete observations for this period.')).toBeVisible();
  await expect(page.locator('.valLegend')).toContainText('Store price $2.00');
  await expect(page.locator('.valLegend')).toContainText('Unit cost $0.00');
});
