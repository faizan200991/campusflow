import { defineConfig } from '@playwright/test'

/**
 * Browser E2E configuration.
 *
 * Runs against the REAL stack with Firebase emulators:
 *   1. npm run emulators        (auth :9099, firestore :8080)
 *   2. FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run api:dev
 *   3. VITE_USE_FIREBASE_EMULATORS=true npm run dev
 *   4. npx playwright test
 *
 * webServer entries below handle 2–3 automatically; the emulators must be
 * started separately (they are long-running Java processes).
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run api:dev',
      url: 'http://localhost:3001/api/health',
      reuseExistingServer: true,
      timeout: 30_000,
      env: {
        FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
        FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
        FIREBASE_PROJECT_ID: 'campusflow-demo',
        NODE_ENV: 'development',
      },
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 30_000,
      env: {
        VITE_USE_FIREBASE_EMULATORS: 'true',
      },
    },
  ],
})
