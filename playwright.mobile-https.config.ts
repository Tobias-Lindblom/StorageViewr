import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e", testMatch: "native-touch.spec.ts", fullyParallel: true,
  forbidOnly: Boolean(process.env.CI), retries: 0, workers: 2, reporter: "list",
  use: { baseURL: "https://127.0.0.1:3443", ignoreHTTPSErrors: true, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "mobile-webkit-https", use: { ...devices["iPhone 13"] } },
    { name: "desktop-chromium-https", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: { command: "node --import tsx scripts/mobile-test-app.ts", url: "https://127.0.0.1:3443/login",
    ignoreHTTPSErrors: true, reuseExistingServer: false, timeout: 180_000 },
});
