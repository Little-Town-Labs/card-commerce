import { defineConfig } from '@playwright/test';
if (!process.env.CARD_URL?.startsWith('http://127.0.0.1:') || process.env.CARD_LOCAL !== 'synthetic')
  throw Error('Use pnpm e2e with the local fixture.');
export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  retries: 0,
  reporter: 'list',
  use: { baseURL: process.env.CARD_URL, trace: 'off', reducedMotion: 'reduce' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 940 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
});
