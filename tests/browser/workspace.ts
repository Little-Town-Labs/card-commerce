import { test, expect, type Page } from '@playwright/test';

async function menu(page: Page) {
  await expect(page.getByLabel('Active location')).toBeVisible();
  const opener = page.getByRole('button', { name: 'Open menu' });
  if (await opener.isVisible()) await opener.click();
}
async function goto(page: Page, name: string) {
  await menu(page);
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible();
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const dialog = (page: Page) => page.getByRole('dialog');
const save = async (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true }).click();
export function workspaceChecks() {
  const errors = new WeakMap<Page, string[]>();
  test.beforeEach(async ({ page }) => {
    const events: string[] = [];
    errors.set(page, events);
    page.on('pageerror', (error) => events.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByLabel('Active location')).toBeVisible();
  });
  test.afterEach(async ({ page }) => {
    expect(errors.get(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
async function newStore(page: Page) {
  await menu(page);
  await page.getByTitle('Switch retailer').click();
  await button(page, 'New retailer').click();
  await page.getByLabel('Retailer name').fill('Sunrise ' + Date.now());
  await save(page, 'Create retailer');
  await expect(dialog(page)).toHaveCount(0);
}

export { menu, goto, button, dialog, save, newStore };
