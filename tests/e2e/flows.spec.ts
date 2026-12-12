import { test, expect } from "@playwright/test";
import { seedUser, MAIN_PAGES } from "./helpers";

// Mỗi test = một nhiệm vụ trong kịch bản usability (docs/TEST_PLAN.md mục 6), chạy tự động.

test("N1 · Onboarding: người mới chọn vùng rồi vào thẳng từ đầu tiên", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/chao-mung/);
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await page.getByRole("button", { name: /Hà Nội/ }).click();
  await page.getByRole("button", { name: "Học từ đầu tiên" }).click();
  await expect(page).toHaveURL(/practice/);
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("—");
  const profile = await page.evaluate(() => JSON.parse(localStorage.getItem("vsl-profile-v1") || "{}"));
  expect(profile).toMatchObject({ region: "hn", onboarded: true, goalAsked: false });
});

test("N1b · Mục tiêu mỗi ngày được hỏi sau 3 từ đã thuộc, chọn xong thì không hỏi nữa", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("__seeded")) return;
    sessionStorage.setItem("__seeded", "1");
    localStorage.setItem("vsl-profile-v1", JSON.stringify({ region: "hcm", onboarded: true, goalAsked: false }));
    const w = { attempts: 1, correct: 1, box: 1, due: Date.now() + 9e7, last: Date.now() };
    localStorage.setItem("vsl-progress-v1", JSON.stringify({ words: { Chào: w, "Cảm ơn": w, "Xin lỗi": w }, streak: 1, bestStreak: 1, score: 30, days: {}, dailyGoal: 5, soundOn: true }));
  });
  await page.goto("/");
  await expect(page.getByText(/Mỗi ngày bạn muốn làm đúng bao nhiêu lần/)).toBeVisible();
  await page.getByRole("button", { name: /10 lần mỗi ngày/ }).click();
  await expect(page.getByText("0 / 10 lần làm đúng")).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Mỗi ngày bạn muốn làm đúng bao nhiêu lần/)).toHaveCount(0);
});

test("N2 · Học tiếp: từ Lộ trình mở đúng bài đang học", async ({ page }) => {
  await seedUser(page);
  await page.goto("/");
  const card = page.getByRole("region", { name: "Tiếp tục học" });
  const word = (await card.getByRole("heading").textContent())!.trim();
  await card.getByRole("link", { name: /Học tiếp/ }).click();
  await expect(page).toHaveURL(/practice/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(word);
  // Từ trong chặng không khoá. Chặng chưa vượt vẫn mở xem được, có ghi chú là chưa mở trên lộ trình.
  await page.goBack();
  await expect(page.getByLabel(/chưa mở$/)).toHaveCount(0);
  await page.getByRole("link", { name: /chưa mở khóa trên lộ trình/ }).first().click();
  await expect(page).toHaveURL(/lesson/);
  await expect(page.getByRole("link", { name: "Bắt đầu bài học" })).toBeVisible();
});

test("N3 · Tra từ không dấu, cả hai nguồn", async ({ page }) => {
  await seedUser(page);
  await page.goto("/tu-dien/");
  const box = page.getByRole("textbox", { name: /Tìm từ/ });
  await box.fill("benh vien");
  await expect(page.getByRole("link", { name: /Bệnh viện/ }).first()).toBeVisible();
  await box.fill("tac dong");
  await page.getByRole("link", { name: /^tác động/ }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("tác động");
  // Từ hai nghĩa: mỗi nghĩa có video riêng
  await page.getByRole("button", { name: /Nghĩa 2/ }).click();
  await expect(page.locator("video")).toHaveAttribute("src", /W03055\.mp4$/);
});

test("N4 · Lưu từ rồi tìm lại ở Từ điển và Hồ sơ", async ({ page }) => {
  await seedUser(page, { saved: [] });
  await page.goto("/tu-dien/tu/?w=nh%C3%A2n%20vi%C3%AAn");
  await page.getByRole("button", { name: /Lưu “nhân viên”/ }).click();
  await expect(page.getByRole("button", { name: /Bỏ lưu “nhân viên”/ })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/tu-dien/");
  await expect(page.getByRole("heading", { name: "Đã lưu gần đây" })).toBeVisible();
  await page.goto("/ho-so/");
  await expect(page.getByRole("link", { name: /1 từ\s*Đã lưu/ })).toBeVisible();
});

test("N5 · Ôn tập: số từ đến hạn khớp giữa các màn", async ({ page }) => {
  await seedUser(page);
  await page.goto("/luyen-tap/");
  const hero = page.getByRole("region", { name: "Từ đến hạn ôn" });
  // Seed có 3 từ đến hạn: Chào (quá hạn), Ho (quá hạn), Cảm ơn (box 1 < 2 nên luôn tới hạn ôn).
  await expect(hero.getByText("3", { exact: true })).toBeVisible();
  await expect(hero.getByRole("link", { name: "Ôn ngay" })).toBeVisible();
  await page.goto("/tu-dien/");
  await expect(page.getByText("3 từ cần ôn lại")).toBeVisible();
});

test("N6 · Câu giao tiếp: 59 câu, câu chưa rõ nghĩa bị ẩn", async ({ page }) => {
  await seedUser(page);
  await page.goto("/cau/");
  await expect(page.locator(".list-row")).toHaveCount(59);
  await expect(page.getByText("trông cậu")).toHaveCount(0);
});

test("N7 · Thanh điều hướng đi được 4 tab; nút tìm mở ô tìm", async ({ page, isMobile }) => {
  await seedUser(page);
  await page.goto("/");
  for (const [name, url] of [
    ["Luyện tập", /luyen-tap/],
    ["Từ điển", /tu-dien/],
    ["Hồ sơ", /ho-so/],
    ["Lộ trình", /\/$/],
  ] as const) {
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
  }
  if (isMobile) {
    await page.getByRole("link", { name: "Tìm từ" }).click();
    await expect(page.getByRole("textbox", { name: /Tìm từ/ })).toBeFocused();
  }
});

// Ba test camera chạy bộ nhận diện tay thật (nặng CPU) → chạy lần lượt, cho thêm thời gian.
test.describe("camera", () => {
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test("N8 · Lần đầu mở camera thấy màn căn khung hình; bấm Mở camera mới vào camera, lần sau vào thẳng", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium" || test.info().project.name !== "android-chromium", "camera giả chỉ có trên Chromium Android");
    await seedUser(page);
    await page.addInitScript(() => {
      const p = JSON.parse(localStorage.getItem("vsl-profile-v1") || "{}");
      if (!sessionStorage.getItem("__intro")) {
        sessionStorage.setItem("__intro", "1");
        delete p.cameraIntroSeen;
        localStorage.setItem("vsl-profile-v1", JSON.stringify(p));
      }
    });
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: /Làm trước camera/ }).click();
    await expect(page.getByRole("heading", { name: "Trước khi mở camera" })).toBeVisible();
    await page.getByRole("button", { name: "Mở camera" }).click();
    await expect(page.getByText(/Đưa tay vào khung|Tay sắp ra ngoài|Lùi ra/)).toBeVisible({ timeout: 20_000 });
    await page.reload();
    await page.getByRole("button", { name: /Làm trước camera/ }).click();
    await expect(page.getByRole("heading", { name: "Trước khi mở camera" })).toHaveCount(0);
    await expect(page.getByText(/Đưa tay vào khung|Tay sắp ra ngoài|Lùi ra/)).toBeVisible({ timeout: 20_000 });
  });

  test("N9 · Không cần mạng ngoài: chặn mọi máy chủ khác, vẫn học và luyện camera được", async ({ page }) => {
    test.skip(test.info().project.name !== "android-chromium", "cần camera giả");
    const external: string[] = [];
    await page.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "localhost") return route.continue();
      external.push(u.hostname);
      return route.abort();
    });
    await seedUser(page);
    await page.goto("/");
    await page.getByRole("region", { name: "Tiếp tục học" }).getByRole("link", { name: /Học tiếp/ }).click();
    await expect(page.locator(".media video")).toHaveJSProperty("readyState", 4);
    await page.getByRole("button", { name: /Làm trước camera/ }).click();
    // Bộ nhận diện tay và model đều nằm trong app
    await expect(page.getByText(/Đưa tay vào khung|Tay sắp ra ngoài|Lùi ra/)).toBeVisible({ timeout: 20_000 });
    // Chế độ tự chấm: không có nút bấm, app chờ người dùng ký
    await expect(page.getByRole("status").filter({ hasText: "Làm theo mẫu" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Bắt đầu" })).toHaveCount(0);
    await expect(page.getByLabel(/^Video mẫu “/)).toBeVisible(); // video mẫu thu nhỏ ở góc khung camera
    expect(external, "app không được gọi máy chủ ngoài ở luồng học chính").toEqual([]);
  });

  test("N10 · Tắt tự chấm trong Cài đặt thì quay về nút bấm có đếm ngược", async ({ page }) => {
    test.skip(test.info().project.name !== "android-chromium", "cần camera giả");
    await seedUser(page);
    await page.goto("/cai-dat/");
    const sw = page.getByRole("switch", { name: "Tự động chấm điểm" });
    await expect(sw).toHaveAttribute("aria-checked", "true"); // mặc định bật
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "false");
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: /Làm trước camera/ }).click();
    const btn = page.getByRole("button", { name: "Bắt đầu" });
    await expect(btn).toBeEnabled({ timeout: 20_000 });
    await btn.click();
    await expect(page.getByRole("button", { name: /Chuẩn bị… \d/ })).toBeVisible();
    await expect(page.getByText(/Không thấy tay trong lúc ghi/)).toBeVisible({ timeout: 15_000 });
  });
});

for (const w of [320, 390, 768, 1280]) {
  test(`R · không cuộn ngang ở ${w}px`, async ({ page }) => {
    test.skip(test.info().project.name !== "desktop-chromium", "đo một lần trên desktop-chromium");
    await seedUser(page);
    await page.setViewportSize({ width: w, height: 800 });
    for (const p of [...MAIN_PAGES, "/chao-mung/", "/tu-dien/tu/?w=t%C3%A1c%20%C4%91%E1%BB%99ng"]) {
      await page.goto(p);
      await page.waitForLoadState("networkidle").catch(() => {});
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect.soft(over, `${p} tràn ${over}px ở ${w}px`).toBeLessThanOrEqual(0);
    }
  });
}
