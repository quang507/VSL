import { defineConfig, devices } from "@playwright/test";

const OFFLINE = /offline\.spec\.ts/;

/**
 * Kiểm thử tự động (tầng 1 của docs/TEST_PLAN.md).
 * Chạy trên bản build tĩnh (out/) giống hệt bản đóng gói Capacitor.
 *   npm run build && npm run test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4, // nhiều hơn thì test camera (MediaPipe chạy CPU) bị nghẽn và WebKit dễ hết bộ nhớ
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "tests/report" }], ["json", { outputFile: "tests/report/results.json" }]],
  use: {
    baseURL: "http://localhost:3100",
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npx serve out -l 3100 --no-clipboard",
    url: "http://localhost:3100",
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    // Logic thuần (không mở trình duyệt): bộ tách động tác của chế độ tự chấm
    { name: "logic", testMatch: /.*\.unit\.ts/ },
    // iPhone Safari (WebKit) — nền tảng chính của người dùng
    { name: "iphone-webkit", testIgnore: OFFLINE, use: { ...devices["iPhone 13"] } },
    // Android Chrome; camera giả để kiểm tra luồng luyện tập
    {
      name: "android-chromium",
      testIgnore: OFFLINE,
      use: {
        ...devices["Pixel 7"],
        permissions: ["camera"],
        launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
      },
    },
    // Máy tính bảng & máy tính
    { name: "desktop-chromium", testIgnore: OFFLINE, use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 860 } } },
    // Web mất mạng: cần Chromium bản đủ và tên miền giả, vì service worker tự tắt ở localhost
    {
      name: "offline",
      testMatch: OFFLINE,
      use: { ...devices["Desktop Chrome"], channel: "chromium", launchOptions: { args: ["--host-resolver-rules=MAP vslv.test 127.0.0.1", "--unsafely-treat-insecure-origin-as-secure=http://vslv.test:3100"] } },
    },
  ],
});
