import { defineConfig } from '@playwright/test'

// Teste în browser pe build-ul de producție (cu VITE_PREVIEW=1, ca să apară și datele
// încă neverificate). Pornește serverul singur dacă nu rulează deja.
const port = Number(process.env.E2E_PORT ?? 3210)

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : undefined,
  },
  webServer: {
    command: `MCP_PREVIEW=1 PORT=${port} node .output/server/index.mjs`,
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
