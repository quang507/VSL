import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { seedUser, ALL_PAGES, STORE } from "./helpers";

// Bản nộp cửa hàng (npm run build:store): không được còn gì của từ điển Bộ GD&ĐT, vì chưa có văn bản cho phép.
test.beforeEach(({}, info) => test.skip(!STORE || info.project.name !== "desktop-chromium", "chỉ cho bản nộp cửa hàng, chạy một lần"));

test("S1 · không màn nào nhắc tới hay gọi tới từ điển Bộ GD&ĐT", async ({ page }) => {
  test.setTimeout(120_000);
  await seedUser(page, { saved: ["Chào", "nhân viên"] });
  const calls: string[] = [];
  page.on("request", (r) => /qipedc|moet\.gov/.test(r.url()) && calls.push(r.url()));
  for (const p of [...ALL_PAGES, "/tu-dien/?tab=all", "/tu-dien/?tab=abc"]) {
    await page.goto(p);
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.body.innerText), p).not.toMatch(/GD&ĐT|QIPEDC|3\.315|vùng ký hiệu|chữ cái|Miền (Bắc|Trung|Nam)/i);
  }
  expect(calls).toEqual([]);
});

test("S2 · file đóng gói không chứa dữ liệu của Bộ", () => {
  const files = readdirSync("out", { recursive: true }) as string[];
  expect(files.filter((f) => /qipedc/i.test(f))).toEqual([]);
  const html = files.filter((f) => f.endsWith(".html")).filter((f) => /GD&amp;ĐT|moet\.gov/.test(readFileSync(`out/${f}`, "utf8")));
  expect(html).toEqual([]);
});

test("S3 · tìm từ: có thì mở bài, không có thì báo", async ({ page }) => {
  await seedUser(page);
  await page.goto("/tu-dien/");
  const box = page.getByRole("textbox", { name: /Tìm từ/ });
  await box.fill("benh vien");
  await expect(page.getByRole("link", { name: /Bệnh viện/ })).toHaveCount(1);
  await box.fill("tac dong");
  await expect(page.getByText("Chưa có “tac dong”")).toBeVisible();
});
