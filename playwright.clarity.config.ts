import { defineConfig, devices } from "@playwright/test";

/* The running-tag check for Microsoft Clarity (`tests/clarity/`, `docs/TESTS.md`). It visits a
   deployment that has a Clarity project id and measures what Clarity leaves in a fresh browser:
   outside the gate, because it needs a build with an id and talks to Microsoft. Run it at each
   release that touches a tagged page or the tag, against production after the promotion:

     CLARITY_CHECK_URL=https://staygreen.io CLARITY_CHECK_ID=<id> npm run clarity:check

   Without `CLARITY_CHECK_URL` every test skips and says why. */

export default defineConfig({
  testDir: "./tests/clarity",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results/clarity",
  timeout: 60_000,
  use: { baseURL: process.env.CLARITY_CHECK_URL || undefined, trace: "retain-on-failure", colorScheme: "light" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], colorScheme: "light" } }],
});
