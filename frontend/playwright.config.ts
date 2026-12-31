import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  timeout: 40000,
  reporter: 'list',
  use: {
    actionTimeout: 7000,
    baseURL: 'http://127.0.0.1:5173',
    viewport: { width: 1440, height: 940 },
    launchOptions: process.env.BR_CHROMIUM
      ? { executablePath: process.env.BR_CHROMIUM, args: ['--no-sandbox', '--disable-dev-shm-usage'] }
      : undefined,
  },
})
