import { defineConfig } from "@playwright/test";

const baseURL = process.env.CANDLELAB_BASE_URL ?? "http://127.0.0.1:3127";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL,
    browserName: "chromium",
    viewport: { width: 1280, height: 960 },
  },
  projects: [1, 2].map((deviceScaleFactor) => ({
    name: `chromium-dpr${deviceScaleFactor}`,
    use: {
      deviceScaleFactor,
      // Chromium's device-pixel ResizeObserver uses the browser scale.
      launchOptions: {
        executablePath: process.env.CANDLELAB_CHROME_PATH,
        args: [`--force-device-scale-factor=${deviceScaleFactor}`],
      },
    },
  })),
  webServer: process.env.CANDLELAB_BASE_URL ? undefined : {
    command: "pnpm run dev --hostname 127.0.0.1 --port 3127",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 90_000,
  },
});
