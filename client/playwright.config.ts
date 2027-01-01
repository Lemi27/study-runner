import { defineConfig } from '@playwright/test'

// The real built client and API, each on its own port, talking across origins
// with VITE_API_URL as in production. The database is new for every run.
const API_PORT = 3210
const CLIENT_PORT = 4310
const CLIENT = `http://127.0.0.1:${CLIENT_PORT}`

const stopNicely = { signal: 'SIGTERM', timeout: 10_000 } as const

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e-results',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 2, // each run draws 3D without a graphics card
  forbidOnly: !!process.env.CI,
  retries: 0, // a test that only passes sometimes should be seen
  reporter: 'list',
  use: {
    baseURL: CLIENT,
    timezoneId: 'UTC',
    locale: 'en-CA',
    trace: { mode: 'retain-on-failure', screenshots: false }, // filming slows the game too much
    screenshot: 'only-on-failure',
    launchOptions: {
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: `npm run build && node_modules/.bin/tsx scripts/e2e-api.mts ${API_PORT} ${CLIENT}`,
      cwd: '../server',
      url: `http://127.0.0.1:${API_PORT}/health`,
      timeout: 90_000,
      gracefulShutdown: stopNicely,
      stderr: 'pipe',
    },
    {
      // Its own folder and port, so it can run beside scripts/phone.sh. Hence
      // also --bypass-lock: Vite otherwise allows one preview per project.
      command: `npm run build -- --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${CLIENT_PORT} --strictPort --bypass-lock`,
      env: { VITE_API_URL: `http://127.0.0.1:${API_PORT}` },
      url: CLIENT,
      timeout: 90_000,
      gracefulShutdown: stopNicely,
    },
  ],
})
