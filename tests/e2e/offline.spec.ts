import { test, expect } from "@playwright/test";
import { seedUser } from "./helpers";

// Chạy ở project "offline" (playwright.config.ts): service worker tự tắt ở localhost nên phải qua tên miền giả.
test("K10 · mở một lần, học một từ, rồi mất mạng vẫn dùng được", async ({ page, context }) => {
  test.setTimeout(90_000);
  const B = "http://vslv.test:3100";
  await seedUser(page);
  await page.goto(`${B}/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.goto(`${B}/practice/?word=Ch%C3%A0o&lesson=chao-hoi`);
  const kept = () => page.evaluate(async () => (await (await caches.open("vslv-v2")).keys()).filter((r) => r.url.includes("Ch%C3%A0o.mp4")).length);
  await expect.poll(kept, { timeout: 15_000 }).toBe(1);
  await context.setOffline(true);
  for (const [u, t] of [["/", "Lộ trình học"], ["/practice/?word=Ch%C3%A0o&lesson=chao-hoi", "Tự quay để so"], ["/hoc/?id=chao-hoi", "Từ mới"], ["/ho-so/", "Thành tích"], ["/cai-dat/", "Sao lưu dữ liệu"]]) {
    await page.goto(B + u);
    await expect(page.getByText(t).first()).toBeVisible();
  }
  await page.goto(`${B}/practice/?word=Ch%C3%A0o&lesson=chao-hoi`);
  await expect(page.locator(".media video")).toHaveJSProperty("readyState", 4);
});
