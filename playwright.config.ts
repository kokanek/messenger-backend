import { defineConfig, devices } from "@playwright/test";

// The end-to-end test drives the real app in a browser, against the whole stack:
// `docker compose up -d --wait`, then `npm run test:e2e`.
//
// The frontend lives in its own repository. Set FRONTEND_DIR to where it is checked out
// (default: next to this repository, as in the course's code/ folder).
const FRONTEND_DIR = process.env.FRONTEND_DIR ?? "../frontend";

// Port 5180 is the frontend's dev port, which .env.example already lists in ALLOWED_ORIGINS,
// so the WebSocket Origin check lets the browser in. Both `vite` and `vite preview` forward
// /api and /ws to the gateway on :8080 (vite.config.ts).
const APP_URL = "http://localhost:5180";

export default defineConfig({
  testDir: "test/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: APP_URL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // On CI: build the frontend and serve the build. Locally: reuse `npm run dev` if it is
    // already running, otherwise do the same as CI.
    command: "npm run build && npx vite preview --port 5180 --strictPort",
    cwd: FRONTEND_DIR,
    url: APP_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
