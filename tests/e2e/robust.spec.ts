import { test, expect, type Page } from "@playwright/test";
import { seedUser, ALL_PAGES, STORE } from "./helpers";

// Test phá: dữ liệu hỏng, đường dẫn sai, camera lỗi, mất mạng, bấm dồn. Mục tiêu: app không bao giờ trắng trang,
// không ném lỗi, và luôn còn đường đi tiếp.

/** Gom lỗi JS chưa bắt và file của app tải hỏng. */
function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`lỗi JS: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|ERR_INTERNET_DISCONNECTED|ERR_FAILED|qipedc|net::/.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && new URL(r.url()).hostname === "localhost") errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

/** Trang còn sống: có <main>, có chữ, không phải màn lỗi của Next. */
async function alive(page: Page) {
  await expect(page.locator("main").first()).toBeVisible();
  const t = await page.evaluate(() => document.body.innerText);
  expect(t).not.toMatch(/Application error|client-side exception|This page could not be found/);
  expect(t.trim().length).toBeGreaterThan(5);
  expect(t, "không lộ giá trị lập trình ra màn hình").not.toMatch(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b/);
}

const desktopOnly = () => test.skip(test.info().project.name !== "desktop-chromium", "chạy một lần là đủ");
const fakeCamOnly = () => {
  test.skip(test.info().project.name !== "android-chromium", "cần camera giả");
  test.setTimeout(150_000); // trình duyệt ẩn chạy bộ dò tay bằng CPU, chậm hơn máy thật nhiều lần
};

test.describe("K1 · mọi màn mở được, không lỗi JS", () => {
  for (const path of ALL_PAGES) {
    for (const progress of [true, false]) {
      test(`${decodeURIComponent(path)} · ${progress ? "có tiến độ" : "người mới"}`, async ({ page }) => {
        const errors = watch(page);
        await seedUser(page, { progress });
        await page.goto(path);
        await page.waitForTimeout(1200);
        await alive(page);
        expect(errors).toEqual([]);
      });
    }
  }
});

test.describe("K2 · đường dẫn sai hoặc thiếu", () => {
  const urls = [
    "/practice/",
    "/practice/?word=",
    "/practice/?word=kh%C3%B4ng-c%C3%B3-t%E1%BB%AB-n%C3%A0y",
    "/practice/?word=Ch%C3%A0o&lesson=khong-co",
    "/practice/?word=%3Cscript%3Ealert(1)%3C%2Fscript%3E",
    "/practice/?word=Cha%CC%80o&lesson=chao-hoi", // "Chào" dạng Unicode tách dấu (NFD), hay gặp khi chép từ máy Mac
    "/lesson/",
    "/lesson/?id=khong-co",
    "/tu-dien/tu/",
    "/tu-dien/tu/?w=khong-co",
    "/tu-dien/tu/?w=t%C3%A1c%20%C4%91%E1%BB%99ng&s=99",
    "/tu-dien/tu/?w=t%C3%A1c%20%C4%91%E1%BB%99ng&s=-1",
    "/tu-dien/luyen/",
    "/tu-dien/luyen/?w=khong-co",
    "/tu-dien/luyen/?w=nh%C3%A2n%20vi%C3%AAn&s=abc",
    "/cau/luyen/",
    "/cau/luyen/?i=9999",
    "/cau/luyen/?i=-1",
    "/cau/luyen/?i=abc",
    "/quiz/?checkpoint=khong-co",
    "/quiz/?mode=khong-co",
    "/tu-dien/?tab=khong-co",
  ];
  for (const u of urls)
    test(decodeURIComponent(u), async ({ page }) => {
      desktopOnly();
      const errors = watch(page);
      await seedUser(page);
      await page.goto(u);
      await page.waitForTimeout(1200);
      await alive(page);
      // từ lạ: app kịp hỏi video trước khi biết từ đó không có, 404 đó vô hại
      const real = /kh%C3%B4ng|script/.test(u) ? errors.filter((e) => !/samples|Failed to load/.test(e)) : errors;
      expect(real).toEqual([]);
      if (/kh%C3%B4ng|script/.test(u)) await expect(page.getByText(/Chưa có bài luyện cho/)).toBeVisible();
      // còn lối ra: có ít nhất một link hoặc nút bấm được
      expect(await page.locator("a[href]:visible, button:visible").count()).toBeGreaterThan(0);
    });
});

test.describe("K3 · dữ liệu lưu trên máy bị hỏng", () => {
  const cases: [string, Record<string, string>][] = [
    ["JSON cụt", { "vsl-profile-v1": '{"name":"A"', "vsl-progress-v1": '{"words":', "vsl-saved-v1": "[" }],
    ["giá trị null", { "vsl-profile-v1": "null", "vsl-progress-v1": "null", "vsl-saved-v1": "null" }],
    ["sai kiểu", { "vsl-profile-v1": '{"onboarded":true,"region":"khong-co","name":123}', "vsl-progress-v1": '{"words":null,"days":null,"dailyGoal":"x"}', "vsl-saved-v1": '{"a":1}' }],
    ["mục tiêu bằng 0", { "vsl-profile-v1": '{"onboarded":true,"region":"hcm"}', "vsl-progress-v1": '{"words":{},"days":{},"dailyGoal":0}' }],
    ["số âm, thiếu trường", { "vsl-profile-v1": '{"onboarded":true}', "vsl-progress-v1": '{"words":{"Chào":{}},"streak":-5,"score":null}' }],
    ["bản cũ", { "vsl-profile-v1": '{"name":"Lan","region":"hn","experienceLevel":"beginner","onboarded":true}', "vsl-progress-v1": '{"words":{"Chào":{"attempts":2,"correct":1}},"streak":1}' }],
  ];
  for (const [name, store] of cases)
    test(name, async ({ page }) => {
      desktopOnly();
      test.setTimeout(90_000);
      const errors = watch(page);
      await page.addInitScript((s) => {
        if (sessionStorage.getItem("__k3")) return;
        sessionStorage.setItem("__k3", "1");
        for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
      }, store);
      for (const p of ["/", "/luyen-tap/", "/tu-dien/", "/ho-so/", "/cai-dat/", "/quiz/", "/the-ghi-nho/", "/practice/?word=Ch%C3%A0o&lesson=chao-hoi", "/lesson/?id=chao-hoi"]) {
        await page.goto(p);
        await page.waitForTimeout(700);
        await alive(page);
      }
      expect(errors).toEqual([]);
    });

  test("trình duyệt chặn hẳn bộ nhớ (chế độ riêng tư gắt)", async ({ page }) => {
    desktopOnly();
    const errors = watch(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } });
    });
    await page.goto("/chao-mung/");
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    if (!STORE) await page.getByRole("button", { name: "Học từ đầu tiên" }).click();
    await expect(page).toHaveURL(/practice/);
    await alive(page);
    expect(errors).toEqual([]);
  });
});

test.describe("K4 · camera hỏng", () => {
  const fail: [string, string][] = [
    ["người dùng từ chối", "NotAllowedError"],
    ["máy không có camera", "NotFoundError"],
    ["camera đang bị app khác dùng", "NotReadableError"],
  ];
  for (const [name, err] of fail)
    for (const url of ["/practice/?word=Ch%C3%A0o&lesson=chao-hoi", "/tu-dien/luyen/?w=nh%C3%A2n%20vi%C3%AAn", "/cau/luyen/?i=13", "/dich/"])
      test(`${name} · ${decodeURIComponent(url)}`, async ({ page }) => {
        desktopOnly();
        test.skip(STORE && url.startsWith("/tu-dien/"), "cần từ điển Bộ GD&ĐT");
        const errors = watch(page);
        await seedUser(page);
        await page.addInitScript((n) => {
          navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Permission denied by system", n); };
        }, err);
        await page.goto(url);
        if (url.includes("practice") || url.includes("cau/")) await page.getByRole("button", { name: "Làm trước camera" }).click();
        await expect(page.getByText(/Chưa mở được camera/).first()).toBeVisible({ timeout: 20_000 });
        const t = await page.evaluate(() => document.body.innerText);
        expect(t, "không hiện thông báo tiếng Anh của trình duyệt").not.toMatch(/Permission denied|NotAllowed|NotFound|NotReadable/);
        await expect(page.getByRole("button", { name: /Thử lại/ }).first()).toBeVisible();
        await alive(page);
        expect(errors).toEqual([]);
      });

  test("trang không có mediaDevices (mở bằng http)", async ({ page }) => {
    desktopOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.addInitScript(() => Object.defineProperty(navigator, "mediaDevices", { value: undefined }));
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: "Làm trước camera" }).click();
    await expect(page.getByText(/Chưa mở được camera/).first()).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/Cannot read|undefined/);
    expect(errors).toEqual([]);
  });

  test("rời màn luyện tập thì camera tắt hẳn (đèn camera không sáng mãi)", async ({ page }) => {
    fakeCamOnly();
    await seedUser(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __tracks: MediaStreamTrack[] };
      w.__tracks = [];
      const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (c) => {
        const s = await orig(c);
        w.__tracks.push(...s.getTracks());
        return s;
      };
    });
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    const live = () => page.evaluate(() => (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks.filter((t) => t.readyState === "live").length);
    await page.getByRole("button", { name: "Làm trước camera" }).click();
    await expect.poll(live, { timeout: 20_000 }).toBe(1);
    // đổi qua lại giữa các bước: không bao giờ giữ hai luồng cùng lúc
    for (const b of ["Tự quay", "Chấm điểm", "Tự quay", "Xem mẫu"]) {
      await page.getByRole("group", { name: "Bước" }).getByRole("button", { name: b, exact: true }).click();
      await page.waitForTimeout(700);
      expect(await live()).toBeLessThanOrEqual(1);
    }
    await expect.poll(live).toBe(0);
    await page.getByRole("button", { name: "Làm trước camera" }).click();
    await expect.poll(live, { timeout: 20_000 }).toBe(1);
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    await expect(page).toHaveURL(/lesson/);
    await expect.poll(live).toBe(0);
  });

  test("camera bị ngắt giữa chừng (cuộc gọi đến) thì tự mở lại", async ({ page }) => {
    fakeCamOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __streams: MediaStream[] };
      w.__streams = [];
      const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (c) => {
        const s = await orig(c);
        w.__streams.push(s);
        return s;
      };
    });
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: "Làm trước camera" }).click();
    const count = () => page.evaluate(() => (window as unknown as { __streams: MediaStream[] }).__streams.length);
    await expect.poll(count, { timeout: 20_000 }).toBe(1);
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const t = (window as unknown as { __streams: MediaStream[] }).__streams[0].getVideoTracks()[0];
      t.stop();
      t.dispatchEvent(new Event("ended"));
    });
    await expect.poll(count, { timeout: 10_000 }).toBe(2);
    await alive(page);
    expect(errors).toEqual([]);
  });
});

test("K4b · điện thoại cầm dọc: cả khung camera lẫn kết quả chấm cùng nằm trong màn hình", async ({ page }) => {
  fakeCamOnly();
  await page.setViewportSize({ width: 412, height: 839 });
  await seedUser(page);
  // camera trước của điện thoại trả khung dọc 720×1280
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement("canvas");
      c.width = 720; c.height = 1280;
      const g = c.getContext("2d")!;
      setInterval(() => { g.fillStyle = `hsl(${Date.now() % 360} 40% 60%)`; g.fillRect(0, 0, 720, 1280); }, 60);
      return c.captureStream(15);
    };
  });
  await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
  await page.getByRole("button", { name: "Làm trước camera" }).click();
  const status = page.getByRole("status").filter({ hasText: "Làm theo mẫu" });
  await expect(status).toBeVisible({ timeout: 90_000 });
  const box = async (sel: string) => page.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, w: r.width, h: r.height }; });
  const cam = await box(".cam");
  expect(cam.w / cam.h).toBeCloseTo(720 / 1280, 1); // không cắt hình
  expect(cam.top).toBeGreaterThanOrEqual(0);
  const line = await status.evaluate((e) => e.getBoundingClientRect().bottom);
  expect(line + 18 + 86, "còn chỗ cho thẻ kết quả ngay dưới dòng trạng thái").toBeLessThanOrEqual(839);
});

test.describe("K5 · tải hỏng, mất mạng", () => {
  test("không tải được model: vẫn xem mẫu, có báo, không trắng trang", async ({ page }) => {
    fakeCamOnly();
    await seedUser(page);
    await page.route("**/models/**", (r) => r.abort());
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: "Làm trước camera" }).click();
    await expect(page.getByText(/Chưa tải được bộ chấm/).first()).toBeVisible({ timeout: 30_000 });
    await alive(page);
  });

  test("không tải được bộ dò tay: có báo lỗi, không treo ở 'Đang mở camera'", async ({ page }) => {
    fakeCamOnly();
    await seedUser(page);
    await page.route("**/mediapipe/**", (r) => r.abort());
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: "Làm trước camera" }).click();
    await expect(page.getByText(/Chưa tải được bộ nhận diện tay/)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByRole("button", { name: /Thử lại/ }).first()).toBeVisible();
    await alive(page);
  });

  test("không tải được danh sách từ và từ điển: các màn chính không trắng", async ({ page }) => {
    desktopOnly();
    test.setTimeout(90_000);
    await seedUser(page);
    await page.route(/labels\.json|qipedc\.json/, (r) => r.abort());
    for (const p of ["/", "/luyen-tap/", "/tu-dien/", "/ho-so/", "/quiz/", "/lesson/?id=chao-hoi", "/tu-dien/tu/?w=nh%C3%A2n%20vi%C3%AAn"]) {
      await page.goto(p);
      await page.waitForTimeout(1500);
      await expect(page.locator("main").first()).toBeVisible();
      const t = await page.evaluate(() => document.body.innerText);
      expect(t, p).not.toMatch(/Application error|undefined|NaN/);
    }
  });

  test("video mẫu không tải được: vẫn có nút đi tiếp", async ({ page }) => {
    desktopOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.route("**/samples/**", (r) => r.abort());
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.waitForTimeout(1500);
    await expect(page.getByRole("button", { name: "Làm trước camera" })).toBeVisible();
    await alive(page);
    expect(errors).toEqual([]);
  });
});

test.describe("K6 · bấm dồn, quay lại, đi nhanh", () => {
  test("bấm dồn nút mở camera và đổi bước liên tục", async ({ page }) => {
    fakeCamOnly();
    test.setTimeout(90_000);
    const errors = watch(page);
    await seedUser(page);
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    for (let i = 0; i < 12; i++) {
      await page.getByRole("group", { name: "Bước" }).getByRole("button", { name: ["Chấm điểm", "Xem mẫu", "Tự quay"][i % 3], exact: true }).click();
      await page.waitForTimeout(i % 2 ? 60 : 250);
    }
    await page.getByRole("group", { name: "Bước" }).getByRole("button", { name: "Chấm điểm", exact: true }).click();
    await expect(page.getByText(/Đưa tay vào khung|Lùi ra|Để cả mặt/).first()).toBeVisible({ timeout: 25_000 });
    await alive(page);
    expect(errors).toEqual([]);
  });

  test("bấm Back của trình duyệt qua 6 màn rồi Forward lại", async ({ page }) => {
    desktopOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.goto("/");
    for (const n of ["Luyện tập", "Từ điển", "Hồ sơ", "Lộ trình"]) await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: n }).click();
    await page.getByRole("link", { name: /Học tiếp/ }).click();
    await expect(page).toHaveURL(/\/hoc\//);
    for (let i = 0; i < 5; i++) { await page.goBack(); await page.waitForTimeout(250); await alive(page); }
    for (let i = 0; i < 5; i++) { await page.goForward(); await page.waitForTimeout(250); await alive(page); }
    expect(errors).toEqual([]);
  });

  test("quay 3 giây rồi rời trang ngay: không lỗi", async ({ page }) => {
    fakeCamOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: "Tự quay để so" }).click();
    await expect(page.getByText(/Đưa tay vào khung|Lùi ra|Để cả mặt/).first()).toBeVisible({ timeout: 25_000 });
    await page.getByRole("button", { name: /Quay 3 giây/ }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Quay lại", exact: true }).first().click();
    await page.waitForTimeout(3500);
    await alive(page);
    expect(errors).toEqual([]);
  });

  test("quay xong, bấm 'Giống mẫu rồi': được tính đúng và sang từ tiếp theo", async ({ page }) => {
    fakeCamOnly();
    const errors = watch(page);
    await seedUser(page, { progress: false });
    await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
    await page.getByRole("button", { name: "Tự quay để so" }).click();
    await expect(page.getByText(/Đưa tay vào khung|Lùi ra|Để cả mặt/).first()).toBeVisible({ timeout: 25_000 });
    await page.getByRole("button", { name: /Quay 3 giây/ }).click();
    await page.getByRole("button", { name: /Giống mẫu rồi/ }).click({ timeout: 60_000 });
    const p = await page.evaluate(() => JSON.parse(localStorage.getItem("vsl-progress-v1") || "{}"));
    expect(p.words["Chào"].correct).toBe(1);
    await expect(page).toHaveURL(/word=C%E1%BA%A3m/, { timeout: 10_000 }); // tự sang "Cảm ơn"
    expect(errors).toEqual([]);
  });

  test("từ cuối bài: làm đúng thì tự về trang bài học, không bắt lại gần máy bấm nút", async ({ page }) => {
    fakeCamOnly();
    const errors = watch(page);
    await seedUser(page, { progress: false });
    await page.goto("/practice/?word=" + encodeURIComponent("Chấp nhận") + "&lesson=chao-hoi");
    await page.getByRole("button", { name: "Tự quay để so" }).click();
    await expect(page.getByText(/Đưa tay vào khung|Lùi ra|Để cả mặt/).first()).toBeVisible({ timeout: 25_000 });
    await page.getByRole("button", { name: /Quay 3 giây/ }).click();
    await page.getByRole("button", { name: /Giống mẫu rồi/ }).click({ timeout: 60_000 });
    await expect(page.getByRole("link", { name: /Hoàn thành “Chào hỏi/ })).toBeVisible();
    await expect(page).toHaveURL(/\/lesson\/?\?id=chao-hoi/, { timeout: 10_000 });
    expect(errors).toEqual([]);
  });
});

test.describe("K7 · màn hình nhỏ, ngang, chữ to", () => {
  const PAGES = [...ALL_PAGES];
  for (const [name, w, h] of [["điện thoại nhỏ 320×568", 320, 568], ["Android phổ biến 360×640", 360, 640], ["xoay ngang 740×360", 740, 360], ["máy tính bảng 820×1180", 820, 1180]] as const)
    test(`${name}: không tràn ngang, chữ không bị cắt`, async ({ page }) => {
      desktopOnly();
      test.setTimeout(120_000);
      await seedUser(page);
      await page.setViewportSize({ width: w, height: h });
      for (const p of PAGES) {
        await page.goto(p);
        await page.waitForTimeout(400);
        const r = await page.evaluate(() => {
          const over = document.documentElement.scrollWidth - window.innerWidth;
          const out = [...document.querySelectorAll<HTMLElement>("main a, main button, main h1, main h2, main p, nav a")]
            .filter((e) => e.offsetParent !== null && !e.closest(".sr-only"))
            .filter((e) => {
              const b = e.getBoundingClientRect();
              let s: HTMLElement | null = e.parentElement;
              for (; s; s = s.parentElement) if (/auto|scroll/.test(getComputedStyle(s).overflowX)) return false; // hàng cuộn ngang có chủ đích
              return b.width > 0 && (b.right > window.innerWidth + 1 || b.left < -1);
            })
            .map((e) => (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 40));
          return { over, out };
        });
        expect.soft(r, `${p} ở ${w}×${h}`).toEqual({ over: 0, out: [] });
      }
    });
});

test.describe("K9 · Đố vui và thi vượt chặng", () => {
  const STAGE = ["Chào", "Cảm ơn", "Xin lỗi", "Xin phép", "Mời vào", "Đồng ý", "Vâng lời", "Chấp nhận"];
  /** Từ của câu đang hỏi = tên file video. */
  const asked = (page: Page) =>
    page.locator('video[aria-label="Video câu hỏi"]').evaluate((v: HTMLVideoElement) => decodeURIComponent(v.currentSrc || v.src).match(/samples\/(.+)\.mp4/)![1]);

  test("bài thi chỉ hỏi từ của chặng; đúng hết thì mở chặng sau", async ({ page }) => {
    desktopOnly();
    await seedUser(page);
    await page.goto("/quiz/?checkpoint=chao-hoi");
    await expect(page.getByRole("button", { name: "Ghép cặp" })).toHaveCount(0);
    const v = await page.locator('video[aria-label="Video câu hỏi"]').boundingBox();
    expect(v!.width / v!.height, "video mẫu vuông, không bị cắt mất tay").toBeCloseTo(1, 1);
    for (let i = 0; i < 5; i++) {
      const w = await asked(page);
      expect(STAGE).toContain(w);
      await page.getByRole("button", { name: w, exact: true }).click();
      await page.getByRole("button", { name: /Câu tiếp theo|Xem kết quả/ }).click();
    }
    await expect(page.getByText("Đạt chuẩn vượt chặng!")).toBeVisible();
    await expect(page.getByText("Đã mở chặng tiếp theo.")).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("vsl-progress-v1")!).passedCheckpoints)).toContain("chao-hoi");
  });

  test("thi trượt thì không báo thành công, không mở chặng", async ({ page }) => {
    desktopOnly();
    await seedUser(page);
    await page.goto("/quiz/?checkpoint=chao-hoi");
    await asked(page);
    for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "Bỏ qua câu này" }).click();
    await expect(page.getByText("Chưa đạt, hãy thử lại!")).toBeVisible();
    await expect(page.getByText(/thành công|Đã mở chặng/)).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("vsl-progress-v1")!).passedCheckpoints ?? [])).not.toContain("chao-hoi");
  });

  test("đổi dạng bài sau khi đã trả lời: không được cộng điểm lần hai", async ({ page }) => {
    desktopOnly();
    await seedUser(page);
    await page.goto("/quiz/?checkpoint=chao-hoi");
    const w = await asked(page);
    await page.getByRole("button", { name: w, exact: true }).click();
    const score = () => page.evaluate(() => JSON.parse(localStorage.getItem("vsl-progress-v1")!).score);
    const before = await score();
    await page.getByRole("button", { name: "Làm trước camera" }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Đoán từ" }).click();
    await expect(page.getByRole("button", { name: w, exact: true })).toBeDisabled();
    expect(await score()).toBe(before);
    await expect(page.getByText("1 đúng")).toBeVisible();
  });

  test("ghép cặp: cột video khác thứ tự cột chữ, nhãn không lộ đáp án", async ({ page }) => {
    desktopOnly();
    await seedUser(page);
    let same = 0;
    for (let i = 0; i < 4; i++) {
      await page.goto("/quiz/");
      await page.getByRole("button", { name: "Ghép cặp" }).click();
      const words = (await page.getByRole("button", { name: /^Từ / }).allTextContents()).map((t) => t.trim());
      const vids = await page.locator("button video").evaluateAll((v) => v.map((x) => decodeURIComponent((x as HTMLVideoElement).src).match(/samples\/(.+)\.mp4/)![1]));
      expect([...vids].sort()).toEqual([...words].sort());
      if (vids.join() === words.join()) same++;
      const h = await page.locator("button video").first().evaluate((v) => v.getBoundingClientRect().height);
      expect(h, "video phải đủ to để thấy ký hiệu").toBeGreaterThan(85);
      for (const w of words) await expect(page.getByRole("button", { name: new RegExp(`^Video.*${w}`) })).toHaveCount(0);
    }
    expect(same).toBeLessThan(4);
  });
});

test.describe("K8 · chữ và tiến độ", () => {
  test("tên rất dài, có emoji, có thẻ HTML: không vỡ bố cục, không chạy mã", async ({ page }) => {
    desktopOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.setViewportSize({ width: 360, height: 640 });
    for (const name of ["Nguyễn Hoàng Thị Phương Uyên Anh", "👩‍👩‍👧‍👦🇻🇳👋🏽", "<img src=x onerror=alert(1)>", "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW"]) {
      await page.goto("/cai-dat/");
      await page.getByRole("textbox").first().fill(name);
      for (const p of ["/", "/ho-so/", "/tu-dien/"]) {
        await page.goto(p);
        await page.waitForTimeout(300);
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${p} với tên ${name}`).toBeLessThanOrEqual(0);
      }
    }
    expect(errors).toEqual([]);
  });

  test("đặt lại tiến độ rồi dùng tiếp được; sao lưu rồi khôi phục ra đúng dữ liệu", async ({ page }) => {
    desktopOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.goto("/cai-dat/");
    const before = await page.evaluate(() => localStorage.getItem("vsl-progress-v1"));
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Tải về" }).click()]);
    const file = await dl.path();
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(() => localStorage.setItem("vsl-profile-v1", JSON.stringify({ region: "hcm", onboarded: true })));
    await page.reload();
    await page.locator('input[type="file"]').setInputFiles(file);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("vsl-progress-v1"))).toBe(before);
    expect(errors).toEqual([]);
  });

  test("khôi phục từ file sai: báo lỗi, không mất dữ liệu đang có", async ({ page }) => {
    desktopOnly();
    const errors = watch(page);
    await seedUser(page);
    await page.goto("/cai-dat/");
    const before = await page.evaluate(() => localStorage.getItem("vsl-progress-v1"));
    for (const body of ["không phải json", "{}", '{"app":"VSLV","data":{"vsl-progress-v1":"rác"}}', '{"app":"VSLV","data":{"vsl-progress-v1":"{\\"words\\":null}"}}']) {
      await page.locator('input[type="file"]').setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(body) });
      await page.waitForTimeout(700);
      expect.soft(await page.evaluate(() => localStorage.getItem("vsl-progress-v1")), `file: ${body}`).toBe(before);
    }
    expect(errors).toEqual([]);
  });
});

test("Loa chỉ đọc khi máy có giọng Việt, không đọc tiếng Việt bằng giọng Anh", async ({ page }) => {
  const fake = (langs: string[]) =>
    page.addInitScript((langs) => {
      const w = window as unknown as { spoken: string[]; SpeechSynthesisUtterance: unknown };
      w.spoken = [];
      w.SpeechSynthesisUtterance = class {
        voice: { lang: string } | null = null;
        constructor(public text: string) {}
      };
      const synth = Object.assign(new EventTarget(), {
        getVoices: () => langs.map((lang) => ({ lang, name: lang })),
        cancel: () => {},
        speak: (u: { text: string; voice: { lang: string } | null }) => w.spoken.push(`${u.voice?.lang}:${u.text}`),
      });
      Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
    }, langs);
  await seedUser(page);
  const loa = page.getByRole("button", { name: /^Nghe phát âm/ });
  await fake(["en-US", "en-GB"]);
  await page.goto("/practice/?word=Ch%C3%A0o&lesson=chao-hoi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào");
  await page.waitForTimeout(1200);
  await expect(loa).toHaveCount(0);
  await fake(["en-US", "vi_VN"]);
  await page.reload();
  await loa.click();
  expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual(["vi_VN:Chào"]);
});

test("Laptop màn thấp: xem mẫu vẫn thấy nút làm trước camera, nút trên video không che mặt", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 740 });
  await seedUser(page);
  await page.goto("/practice/?word=M%E1%BB%9Di%20v%C3%A0o&lesson=chao-hoi");
  await expect(page.getByRole("button", { name: "Làm trước camera" })).toBeInViewport({ ratio: 1 });
  const v = (await page.locator(".media").boundingBox())!;
  for (const name of ["Đổi tốc độ video", "Lật video cho người thuận tay trái"]) {
    const b = (await page.getByRole("button", { name }).boundingBox())!;
    const gap = Math.min(Math.abs(b.x + b.width - (v.x + v.width / 2)), Math.abs(b.x - (v.x + v.width / 2)));
    expect(gap, `${name} cách giữa video (chỗ mặt người làm mẫu)`).toBeGreaterThan(v.width * 0.18);
  }
});
