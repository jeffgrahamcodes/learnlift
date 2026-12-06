import { defineConfig } from '@playwright/test';

// Starts the backend with the stand-in AI on port 8100 and a production build of the
// frontend on port 3100, then runs the specs in the installed Google Chrome at a
// Chromebook-sized window. Nothing else needs to be running.
const API = 'http://localhost:8100';
const WEB = 'http://localhost:3100';

export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'line' : 'list',
  timeout: 45_000,
  use: {
    baseURL: WEB,
    channel: 'chrome',
    viewport: { width: 1366, height: 768 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'uv run --directory backend uvicorn app.main:app --port 8100',
      cwd: '..',
      url: `${API}/api/health`,
      reuseExistingServer: false,
      stdout: 'ignore',
      env: {
        AI_STUB: 'true',
        OPENAI_MODEL: 'stub',
        ALLOWED_ORIGINS: WEB,
        DAILY_REQUEST_LIMIT: '100000',
        // Every e2e request comes from 127.0.0.1 (plan risk 7); pytest covers this limit
        E2E_LIFT_NETWORK_LIMIT: 'true',
      },
    },
    {
      command: 'npm run build -w frontend && npm run start -w frontend -- -p 3100',
      cwd: '..',
      url: WEB,
      reuseExistingServer: false,
      timeout: 240_000,
      stdout: 'ignore',
      env: {
        NEXT_PUBLIC_API_URL: API,
        // Its own build folder, so a running `npm run dev` keeps its .next (plan risk 10)
        NEXT_DIST_DIR: '.next-e2e',
        NEXT_TELEMETRY_DISABLED: '1',
      },
    },
  ],
});
