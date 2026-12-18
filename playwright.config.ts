import { defineConfig, devices } from "@playwright/test";

const PORT = 3107;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Replay mode: no model key is passed, so no model is ever called.
    command: `npx next start --port ${PORT} --hostname 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/dashboard`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { GENERATION_MODE: "replay", THESYS_API_KEY: "", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
