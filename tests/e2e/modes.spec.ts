import { test, expect, type Page } from "@playwright/test";
import { seedUser, STORE } from "./helpers";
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
  test.skip(STORE, "cần từ điển Bộ GD&ĐT");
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
  test.skip(STORE, "cần từ điển Bộ GD&ĐT");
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

// M7 · Bài học trộn: xem, đoán, chọn video, tình huống, ghép cặp, camera
const wordOf = (src: string) => decodeURIComponent(src).match(/samples\/(.+)\.mp4/)![1].normalize("NFC");
async function playRound(page: Page, wrongFirst = false) {
  const kinds: string[] = [];
  let wrong = wrongFirst;
  for (let i = 0; i < 40; i++) {
    const go = page.getByRole("button", { name: "Tiếp tục" });
    const kind = (await page.locator("main > section").getAttribute("aria-label"))!;
    kinds.push(kind);
    if (kind === "Làm trước camera") return kinds;
    if (kind === "Đoán nghĩa") {
      const w = wordOf((await page.locator("section video").getAttribute("src"))!);
      const opts = await page.locator("section button[aria-pressed]").allTextContents();
      await page.getByRole("button", { name: wrong ? opts.find((o) => o !== w)! : w, exact: true }).click();
      await expect(page.getByRole("status")).toHaveText(wrong ? `Đáp án: ${w}` : "Đúng rồi!");
      wrong = false;
    } else if (kind === "Chọn video" || kind === "Tình huống") {
      const h = (await page.getByRole("heading", { level: 1 }).textContent())!;
      const w = kind === "Chọn video" ? h.match(/“(.+)”/)![1] : SITUATIONS.find((s) => h.startsWith(s.text))!.answer;
      const ws = await page.locator("section button video").evaluateAll((v) => v.map((x) => (x as HTMLVideoElement).src));
      await page.locator("section button").nth(ws.map(wordOf).indexOf(w)).click();
      await expect(page.getByRole("status")).toHaveText("Đúng rồi!");
    } else if (kind === "Ghép cặp") {
      for (const w of (await page.getByRole("button", { name: /^Từ / }).allTextContents()).map((t) => t.trim())) {
        await page.getByRole("button", { name: new RegExp(`^Từ ${w}`) }).click();
        const ws = await page.locator("button video").evaluateAll((v) => v.map((x) => (x as HTMLVideoElement).src));
        await page.locator("button:has(video)").nth(ws.map(wordOf).indexOf(w)).click();
      }
    }
    await expect(go).toBeInViewport();
    await page.waitForTimeout(400); // nút bỏ qua cú bấm quá sớm (bấm đúp)
    await go.click();
  }
  throw new Error("lượt học không kết thúc");
}

test("M7 · bài học trộn: học hết 8 từ trong hai lượt, câu sai được hỏi lại", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit bản Windows không giải mã MP4 nên không biết video nào là từ nào");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await seedUser(page, { progress: false });
  await page.goto("/lesson/?id=chao-hoi");
  await page.getByRole("link", { name: "Bắt đầu bài học" }).click();
  await expect(page).toHaveURL(/hoc/);
  const kinds = await playRound(page, true);
  for (const k of ["Từ mới", "Đoán nghĩa", "Chọn video", "Tình huống", "Ghép cặp"]) expect(kinds).toContain(k);
  expect(kinds.filter((k) => k === "Đoán nghĩa"), "4 câu + 1 câu hỏi lại").toHaveLength(5);
  await page.getByRole("button", { name: "Để sau" }).click();
  await expect(page.getByRole("heading", { name: "Xong 4 từ!" })).toBeVisible();
  await expect(page.getByText("+40 XP")).toBeVisible();
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem("vsl-progress-v1")!));
  expect(Object.keys(p.words).sort()).toEqual(["Chào", "Cảm ơn", "Xin lỗi", "Xin phép"].sort());
  expect(Object.values(p.words as Record<string, { attempts: number }>).filter((s) => s.attempts === 2), "từ làm sai có ghi lần sai").toHaveLength(1);

  await page.getByRole("button", { name: "Học tiếp" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mời vào");
  await playRound(page);
  await page.getByRole("button", { name: "Để sau" }).click();
  await expect(page.getByRole("link", { name: "Thi vượt chặng" })).toBeVisible();
  await page.getByRole("link", { name: "Về bài học" }).click();
  await expect(page.getByText("8/8")).toBeVisible();
  expect(errors).toEqual([]);
});

test("M8 · bài học trộn: bấm đúp không làm trôi từ mới hay kết quả", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "WebKit bản Windows không giải mã MP4");
  await page.setViewportSize({ width: 740, height: 360 }); // màn thấp: nút Tiếp tục hiện đè lên đúng chỗ vừa bấm
  await seedUser(page, { progress: false });
  await page.goto("/hoc/?id=chao-hoi");
  const h1 = page.getByRole("heading", { level: 1 });
  const go = page.getByRole("button", { name: "Tiếp tục" });
  await expect(h1).toHaveText("Chào");
  await page.waitForTimeout(400);
  await go.dblclick();
  await expect(h1).toHaveText("Cảm ơn");
  await page.waitForTimeout(400);
  await go.click();
  await page.locator("section button[aria-pressed]").last().dblclick();
  await expect(page.getByRole("status")).toBeVisible();
  await expect(h1).toHaveText("Đây là từ nào?");
});

test("M9 · bài học trộn: video không tải được thì cho đi tiếp, không trừ điểm", async ({ page }) => {
  await seedUser(page, { progress: false });
  await page.route("**/samples/*.mp4", (r) => r.abort());
  await page.goto("/hoc/?id=chao-hoi");
  for (let i = 0; i < 20 && !(await page.getByRole("button", { name: "Để sau" }).count()); i++) {
    const go = page.getByRole("button", { name: "Tiếp tục" });
    await expect(go).toBeVisible();
    await page.waitForTimeout(400);
    await go.click();
  }
  await page.getByRole("button", { name: "Để sau" }).click();
  await expect(page.getByRole("heading", { name: "Xong lượt này!" })).toBeVisible();
  const words = await page.evaluate(() => JSON.parse(localStorage.getItem("vsl-progress-v1") || '{"words":{}}').words);
  expect(words).toEqual({});
});
