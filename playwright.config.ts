import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // Every test starts its own copy of the desktop app.
  workers: 2,
  reporter: 'list',
});
