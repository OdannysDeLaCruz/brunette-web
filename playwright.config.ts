import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:3100', ...devices['Pixel 7'] },
  webServer: { command: 'pnpm build && pnpm start -p 3100', url: 'http://localhost:3100', reuseExistingServer: true, timeout: 300_000 },
})
