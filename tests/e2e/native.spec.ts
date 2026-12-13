import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { STORE } from "./helpers";

// Giả lập bản cài Capacitor: https://localhost, đường dẫn không đuôi file thì trả về trang chủ index.html
// (WebViewLocalServer của Android, CapacitorRouter của iOS). Nhiều lỗi chỉ xảy ra ở đây mà web không có.
const MIME: Record<string, string> = { html: "text/html", js: "application/javascript", css: "text/css", json: "application/json", mp4: "video/mp4", webp: "image/webp", png: "image/png", svg: "image/svg+xml", jpg: "image/jpeg", woff2: "font/woff2", wasm: "application/wasm", txt: "text/plain" };

async function capacitor(page: Page) {
  await page.route("https://localhost/**", (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname);
    const file = path.join("out", /\.[a-z0-9]+$/i.test(p) ? p : "index.html");
    if (!existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404 });
    return route.fulfill({ body: readFileSync(file), contentType: MIME[file.split(".").pop()!] ?? "application/octet-stream" });
  });
  await page.addInitScript(() => {
    localStorage.setItem("vsl-profile-v1", JSON.stringify({ region: "hcm", onboarded: true, cameraIntroSeen: true }));
  });
}

test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop-chromium", "chạy một lần là đủ"));

for (const [url, want] of [
  ["/practice/?word=Ch%C3%A0o&lesson=chao-hoi", "Tự quay để so"],
  ["/tu-dien/tu/?w=nh%C3%A2n%20vi%C3%AAn", STORE ? "Không tìm thấy" : "nhân viên"],
  ["/cai-dat/", "Sao lưu dữ liệu"],
  ["/quiz/?checkpoint=chao-hoi", "Thi vượt chặng"],
] as const)
  test(`bản cài · tải lại ở ${decodeURIComponent(url)} vẫn đúng trang`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await capacitor(page);
    await page.goto(`https://localhost${url}`);
    await expect(page.getByText(want).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(want).first()).toBeVisible();
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(url); // địa chỉ gọn, không lộ index.html
    expect(errors).toEqual([]);
  });

test("bản cài · camera lỗi, bấm Thử lại thì ở nguyên bài đang học", async ({ page }) => {
  await capacitor(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("x", "NotAllowedError"); };
  });
  await page.goto("https://localhost/");
  await page.getByRole("link", { name: /^Bài học .*, bắt đầu học$/ }).first().click();
  await page.getByRole("button", { name: "Làm trước camera" }).click();
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("button", { name: "Làm trước camera" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lộ trình học" })).toHaveCount(0);
});

test("bản cài · link chia sẻ là địa chỉ công khai, không phải localhost", async ({ page }) => {
  await capacitor(page);
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).androidBridge = { postMessage() {} }; // Capacitor nhận ra là Android
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => void ((window as unknown as { __copied: string }).__copied = t) } });
  });
  page.on("dialog", (d) => void d.accept());
  await page.goto("https://localhost/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
  await page.getByRole("button", { name: /^Chia sẻ/ }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __copied?: string }).__copied)).toContain("https://quang507.github.io/VSL/practice/?word=Ch%C3%A0o");
});
