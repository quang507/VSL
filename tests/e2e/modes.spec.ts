import { test, expect, type Page } from "@playwright/test";
import { seedUser } from "./helpers";
import { SITUATIONS } from "../../lib/situations";

const score = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("vsl-progress-v1") || '{"score":0}').score);

/** Cảnh đang hỏi (chờ chia bài xong, trước đó tiêu đề là "…") */
async function scene(page: Page) {
  const h = page.getByRole("heading", { level: 1 });
  await expect(h).not.toHaveText("…");
  const text = (await h.textContent())!.trim();
  return SITUATIONS.find((x) => x.text === text)!;
}

test("M1 · Chọn video đúng: chơi hết ván, từ đã thuộc ra trước, đúng thì tính tiến độ", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit bản Windows không giải mã MP4 nên không biết video nào là từ nào");
  await seedUser(page); // đã thuộc: Chào, Cảm ơn, Ho
  await page.goto("/luyen-tap/");
  await page.getByRole("link", { name: "Chọn video đúng" }).click();
  await expect(page).toHaveURL(/tinh-huong/);
  const before = await score(page);
  for (let i = 0; i < 8; i++) {
    const s = await scene(page);
    if (i < 2) expect(["Chào", "Cảm ơn"]).toContain(s.answer);
    // chưa chọn thì nhãn không được lộ chữ
    await expect(page.getByRole("button", { name: /^Ký hiệu \d$/ })).toHaveCount(4);
    const words = await page.locator("button video").evaluateAll((v) => v.map((x) => decodeURIComponent((x as HTMLVideoElement).src).match(/samples\/(.+)\.mp4/)![1]));
    const want = i === 3 ? s.wrong[0] : s.answer; // câu thứ tư cố ý chọn sai
    await page.getByRole("button", { name: `Ký hiệu ${words.indexOf(want) + 1}` }).click();
    await expect(page.getByRole("status")).toHaveText(i === 3 ? `Đáp án: ${s.answer}` : "Đúng rồi!");
    await page.getByRole("button", { name: /Câu tiếp theo|Xem kết quả/ }).click();
  }
  await expect(page.getByText("7/8")).toBeVisible();
  await expect(page.getByText("Xem lại")).toBeVisible();
  expect(await score(page)).toBe(before + 70);
  await page.getByRole("button", { name: "Chơi lại" }).click();
  await expect(page.getByText(/Câu 1\/8/)).toBeVisible();
});

test("M2 · Chọn video đúng: bấm Hiện chữ rồi chọn đúng thì không cộng điểm", async ({ page }) => {
  await seedUser(page);
  await page.goto("/tinh-huong/");
  const before = await score(page);
  const s = await scene(page);
  await page.getByRole("button", { name: "Hiện chữ" }).click();
  await page.getByRole("button", { name: s.answer, exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Đúng rồi!");
  expect(await score(page)).toBe(before);
});

test("M3 · Chơi 2 người: màn đưa máy và màn đoán không lộ từ, đổi vai, đếm đúng", async ({ page }) => {
  await seedUser(page, { progress: false });
  await page.goto("/luyen-tap/");
  await page.getByRole("link", { name: "Chơi 2 người" }).click();
  await page.getByRole("button", { name: /^Cơ thể/ }).click(); // 5 từ
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  const seen: string[] = [];
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText(`Người ${(i % 2) + 1} làm`)).toBeVisible();
    const word = (await page.getByRole("heading", { level: 1 }).textContent())!.trim();
    seen.push(word);
    if (i === 0) {
      await page.getByRole("button", { name: "Xem mẫu" }).click();
      await expect(page.locator(".media video")).toBeVisible();
    }
    await page.getByRole("button", { name: "Làm xong" }).click();
    expect(await page.evaluate(() => document.body.innerText)).not.toContain(word);
    await expect(page.locator("video")).toHaveCount(0);
    await page.getByRole("button", { name: /^Tôi là người/ }).click();
    await expect(page.getByRole("status")).toHaveCount(0);
    const cards = page.locator("button.card");
    await expect(cards).toHaveCount(4);
    if (i === 1) await cards.filter({ hasNotText: new RegExp(`^\\s*${word}$`) }).first().click();
    else await page.getByRole("button", { name: word, exact: true }).click();
    await expect(page.getByRole("status")).toContainText(i === 1 ? `Đó là “${word}”` : "Đúng rồi!");
    await page.getByRole("button", { name: /^Đổi vai|^Xem kết quả/ }).click();
  }
  expect(new Set(seen).size).toBe(5); // không lặp từ trong một ván
  await expect(page.getByText("Đoán đúng 4/5 từ")).toBeVisible();
  expect(await score(page)).toBe(0); // chơi chung máy: không ghi vào tiến độ của chủ máy
});

test("M4 · Chọn video đúng: video không tải được thì có báo, bấm Hiện chữ vẫn chơi tiếp được", async ({ page }) => {
  await seedUser(page);
  await page.route("**/samples/*.mp4", (r) => r.abort());
  await page.goto("/tinh-huong/");
  const s = await scene(page);
  await expect(page.getByText("Chưa tải được video").first()).toBeVisible();
  await page.getByRole("button", { name: "Hiện chữ" }).click();
  await page.getByRole("button", { name: s.answer, exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Đúng rồi!");
});

test("M5 · Nhìn tay đoán chữ: cả từ chỉ sang chữ kế khi video phát xong, góc in đáp án bị che, không lệch ngang", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit bản Windows không giải mã MP4");
  await seedUser(page);
  const served: string[] = [];
  await page.route("**/videos/*.mp4", (r) => {
    served.push(r.request().url());
    return r.fulfill({ path: "public/samples/Giúp.mp4", contentType: "video/mp4" }); // dài 1,46 giây
  });
  await page.goto("/tu-dien/");
  await page.getByRole("button", { name: /^Chữ cái & Số/ }).click();
  await page.getByRole("button", { name: "Cả từ" }).click();
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  const video = page.locator("main video[autoplay]");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.1);
  // qua 0,8 giây (mốc cũ) vẫn phải còn ở chữ đầu
  await video.evaluate((v: HTMLVideoElement) => v.pause());
  await page.waitForTimeout(1200);
  await expect(page.getByText(/^Chữ 1\/\d$/)).toBeVisible();
  await video.evaluate((v: HTMLVideoElement) => v.play());
  await expect(page.getByText("Chọn đáp án")).toBeVisible({ timeout: 20_000 });
  const cover = await video.evaluate((v) => {
    const b = v.getBoundingClientRect();
    const top = document.elementsFromPoint(b.right - 20, b.top + 10)[0];
    return top !== v && top.tagName === "SPAN";
  });
  expect(cover, "góc trên bên phải phải có miếng che").toBe(true);
  expect(await page.locator("main").evaluate((m) => m.scrollLeft)).toBe(0);
});

test("M6 · video từ điển tải xong mà đứng hình thì tự chạy tiếp; đổi tốc độ có tác dụng", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit bản Windows không giải mã MP4");
  await seedUser(page);
  await page.route("**/videos/*.mp4", (r) => r.fulfill({ path: "public/samples/Giúp.mp4", contentType: "video/mp4" }));
  await page.goto("/tu-dien/tu/?w=" + encodeURIComponent("a"));
  const video = page.locator(".vid video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Đổi tốc độ video" }).click();
  expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(0.5);
  // giả lập đứng hình: thời gian không nhích, ghi lại xem có được tua tại chỗ không
  await video.evaluate((v: HTMLVideoElement) => {
    Object.defineProperty(v, "currentTime", { configurable: true, get: () => 0.5, set: (t) => ((window as unknown as { nudge: number }).nudge = t) });
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { nudge?: number }).nudge)).toBe(0.5);
});
