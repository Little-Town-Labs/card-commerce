import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { ownerCode } from './scenarios.mjs';
import { menu, goto, save, button, dialog } from '../browser/workspace.ts';

async function context(browser, address, phone) {
  const session = await browser.newContext({
    baseURL: address,
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 940 },
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: 'reduce',
  });
  await allowPreview(session, address);
  return session;
}

async function allowPreview(session, address) {
  await session.addCookies([
    { name: 'preview-test', value: 'allowed', url: address, secure: true, httpOnly: true },
  ]);
}

async function fits(page) {
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'page exceeds viewport',
  );
}

// Check both a status request and a queued ticket losing platform access.
// A denied operator cannot resume sales by going offline or reloading.
async function gateRecovery(page, h, unsent) {
  const session = page.context();
  const locked = page.getByRole('heading', { name: 'Sales locked' });
  const counter = unsent ? 'tickets' : 'status';
  const before = h.gate[counter];
  await session.clearCookies({ name: 'preview-test' });
  if (unsent) await session.setOffline(false);
  else await button(page, 'Sync now').click();
  await expect(locked).toBeVisible();
  await expect(page.getByText(/Restore access/)).toBeVisible();
  assert.ok(h.gate[counter] > before);
  assert.equal(h.gate.followed, 0);
  await expect(button(page, 'Add issued PLAY-1')).toHaveCount(0);
  await session.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(locked).toBeVisible();
    await expect(button(page, 'Record test cash')).toHaveCount(0);
    await expect(page.getByText(unsent + ' unsent', { exact: true })).toBeVisible();
    await allowPreview(session, h.address);
  } finally {
    await session.setOffline(false);
  }
  await expect(button(page, 'Add issued PLAY-1')).toBeVisible();
  await expect(page.getByText('0 unsent', { exact: true })).toBeVisible();
  await expect(page.getByText(/Offline reload ready/)).toBeVisible();
}

async function testShift(page, h) {
  await goto(page, 'Register');
  await button(page, 'Open register').click();
  await page.getByLabel('Opening cash (USD)').fill('50.00');
  await page.getByLabel('Allocate PLAY-1').fill('2');
  await save(page, 'Issue stock & open');
  await expect(page).toHaveURL(/\/till$/);
  await expect(page.getByText(/Offline reload ready/))
    .toBeVisible({ timeout: 12000 })
    .catch(async (e) => {
      console.log(
        'Shell verification failed. Fixture gate denials',
        h.gate.denied,
        await page.evaluate(async () => ({
          registrations: (await navigator.serviceWorker.getRegistrations()).length,
          shell: !!(await caches.match('/till')),
          assets: (await (await caches.open('card-till-shell-v1')).keys()).length,
        })),
      );
      throw e;
    });
  await fits(page);
  const sent = await page.evaluate(async () => {
    const cache = await caches.open('card-till-shell-v1');
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  });
  assert.ok(
    sent.includes('/till') &&
      sent.every((path) => path === '/till' || path.startsWith('/_next/static/')),
  );
  // An authentication redirect must not replace the working offline shell.
  h.gate.redirect = true;
  const accepted = await page.evaluate(async () => {
    const worker = await navigator.serviceWorker.ready;
    return new Promise((resolve) => {
      const port = new MessageChannel();
      const timer = setTimeout(() => resolve('timeout'), 5000);
      port.port1.onmessage = (e) => {
        clearTimeout(timer);
        resolve(e.data);
      };
      worker.active.postMessage({ files: [] }, [port.port2]);
    });
  });
  h.gate.redirect = false;
  assert.equal(accepted, false);
  assert.ok(h.gate.denied > 0);
  await gateRecovery(page, h, 0);
  await page.context().setOffline(true);
  try {
    await expect(page.getByText('Offline', { exact: true })).toBeVisible();
    await button(page, 'Add issued PLAY-1').click();
    await page.getByLabel('Cash received (USD)').fill('5');
    await button(page, 'Record test cash').click();
    await expect(page.getByText('1 unsent', { exact: true })).toBeVisible();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('1 unsent', { exact: true })).toBeVisible();
    await expect(button(page, 'Add issued PLAY-1')).toContainText('1 left');
    await gateRecovery(page, h, 1);
  } finally {
    await page.context().setOffline(false);
  }
  await expect(page.getByText('0 unsent', { exact: true })).toBeVisible({ timeout: 10000 });
  await button(page, 'Close shift').click();
  await page.getByLabel('Counted cash (USD)').fill('54.99');
  await button(page, 'Confirm count & close').click();
  await expect(page.getByText('Shift closed')).toBeVisible();
  await expect(page.getByText('$0.00', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Return to workspace' }).click();
}

export async function browserChecks(h, db, env) {
  const browser = await chromium.launch({ args: ['--ignore-certificate-errors-spki-list=' + h.spki] });
  try {
    for (const phone of [false, true]) {
      const staff = await context(browser, h.address, phone);
      const page = await staff.newPage();
      page.setDefaultTimeout(9000);
      const errors = [];
      const observe = (p) => {
        p.on('pageerror', () => errors.push('browser exception'));
        p.on('request', (r) => {
          if (r.url().includes('demo/session')) errors.push('unexpected sample session');
        });
      };
      observe(page);
      await page.goto('/');
      const access = page.getByLabel('Access code');
      await expect(access).toBeVisible();
      await expect(page.getByText('Choose a demo profile')).toHaveCount(0);
      await fits(page);
      await access.fill('invalid');
      await button(page, 'Continue').click();
      await expect(page.getByText(/invalid or expired/)).toBeVisible();
      await access.fill(await ownerCode(db.installer, env));
      await button(page, 'Continue').click();
      await expect(page.getByLabel('Active location')).toBeVisible();
      await expect(page.getByText('Starlight').filter({ visible: true }).first()).toBeVisible();
      const privateCookie = (await staff.cookies()).find((c) => c.name === '__Host-card_preview');
      assert.ok(privateCookie?.httpOnly && privateCookie.secure && privateCookie.sameSite === 'Strict');
      assert.ok(!(await page.evaluate(() => document.cookie)).includes('card_preview'));
      await fits(page);
      await goto(page, 'Inventory');
      await button(page, 'Add product').click();
      await page.getByLabel('Price (USD)').fill('6.99');
      await page.getByLabel('SKU', { exact: true }).fill('OP-TEST');
      await button(page, 'Find in Card Data').click();
      const search = page.getByLabel('Search Card Data');
      await search.fill('OP18-031');
      await expect(dialog(page)).toContainText('Alternate Art');
      await expect(dialog(page)).toContainText(/Price unavailable|Stale · price unavailable/);
      await expect(button(page, 'Use booster pack')).toHaveCount(0);
      await search.fill('pack');
      await expect(dialog(page)).toContainText(/-2\.00% over 7d|Stale · price unavailable/);
      await fits(page);
      await button(page, 'Use booster pack').click();
      await expect(page.getByLabel('Product name')).toHaveValue('The Dominance of God');
      await expect(page.getByLabel('Variant', { exact: true })).toHaveValue('Booster Pack');
      await expect(page.getByLabel('Price (USD)')).toHaveValue('6.99');
      await expect(page.getByLabel('SKU', { exact: true })).toHaveValue('OP-TEST');
      await save(page, 'Cancel');
      await goto(page, 'Reports');
      await expect(page.getByText('Net collected').first()).toBeVisible();
      await goto(page, 'Storefront');
      await expect(page.getByRole('link', { name: 'Open shop' })).toHaveAttribute(
        'href',
        '/shop/preview-cards',
      );
      await fits(page);

      const shopper = await context(browser, h.address, phone);
      const guest = await shopper.newPage();
      guest.setDefaultTimeout(9000);
      observe(guest);
      await guest.goto('/shop/preview-cards');
      await expect(guest.getByText('Private preview · Test orders only')).toBeVisible();
      await fits(guest);
      await button(guest, 'Add PLAY-1').click();
      await save(guest, 'Checkout');
      await save(guest, 'Place test order');
      await expect(dialog(guest)).toContainText('Test order #');
      await expect(dialog(guest)).toContainText('Pickup');
      await guest.reload();
      await button(guest, 'My order').click();
      await expect(dialog(guest)).toContainText('Test order #');
      assert.ok(!(await shopper.cookies()).some((c) => c.name === '__Host-card_preview'));
      await shopper.close();

      await testShift(page, h);
      await menu(page);
      await page.getByTitle('Account').click();
      await save(page, 'Sign out');
      await expect(access).toBeVisible();
      assert.ok(!(await staff.cookies()).some((c) => c.name === '__Host-card_preview'));
      assert.deepEqual(errors, []);
      await staff.close();
      console.log(
        (phone ? 'Phone' : 'Desktop') +
          ' preview, pickup, status and ticket redirects, offline recovery and sign-out passed.',
      );
    }
  } finally {
    await browser.close();
  }
}
