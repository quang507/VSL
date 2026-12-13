// Chụp ảnh màn hình cho App Store / Google Play từ bản build tĩnh (out/).
// iPhone 6,9": 1290×2796 (430×932 @3x) · iPad 13": 2064×2752 (1032×1376 @2x).
// Google Play bắt buộc tỉ lệ 9:16 (ảnh iPhone 1290×2796 dài quá, bị từ chối):
//   điện thoại 1080×1920 (405×720 @8/3) · máy tính bảng 1620×2880 (810×1440 @2x), dùng chung cho mục 7 inch và 10 inch.
// Chạy: npm run build:store && npm run store:screenshots   (bản nộp, không có từ điển Bộ GD&ĐT)
// Ảnh 2 là app chấm thật: scripts/make_y4m.py đổi video mẫu thành camera giả (cần Python có opencv).
//   STORE_DEVICES=android-phone,android-tablet  chỉ chụp các bộ này (mặc định: tất cả)
//   PW_CHANNEL=chrome                           dùng Chrome cài sẵn khi máy chưa có Chromium của Playwright
import { chromium } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3190;
const base = `http://localhost:${PORT}`;
const DEVICES = [
  { dir: "iphone", viewport: { width: 430, height: 932 }, scale: 3, mobile: true },
  { dir: "ipad", viewport: { width: 1032, height: 1376 }, scale: 2 },
  { dir: "android-phone", viewport: { width: 405, height: 720 }, scale: 8 / 3, mobile: true },
  { dir: "android-tablet", viewport: { width: 810, height: 1440 }, scale: 2 },
].filter((d) => !process.env.STORE_DEVICES || process.env.STORE_DEVICES.split(",").includes(d.dir));
const CAMERA_WORD = "Chào";
const SHOTS = [
  ["1-lo-trinh", "/"],
  ["2-lam-truoc-camera", `/practice/?word=${encodeURIComponent(CAMERA_WORD)}&lesson=chao-hoi`],
  ["3-bai-hoc", "/hoc/?id=chao-hoi"],
  ["4-tu-dien", "/tu-dien/"],
  ["5-luyen-tap", "/luyen-tap/"],
  ["6-ho-so", "/ho-so/"],
];

// Dữ liệu mẫu: người dùng "Minh" đã học vài ngày
function seed() {
  const now = Date.now();
  const key = (d) => {
    const t = new Date(now - d * 864e5);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  };
  const w = (attempts, correct, box, dueIn, lastAgo) => ({ attempts, correct, box, due: now + dueIn, last: now - lastAgo });
  localStorage.setItem("vsl-profile-v1", JSON.stringify({ name: "Minh", region: "hn", onboarded: true, vibrate: true, flash: true, slowVideo: false, cameraIntroSeen: true }));
  localStorage.setItem(
    "vsl-progress-v1",
    JSON.stringify({
      words: { Chào: w(4, 4, 3, -1000, 3600e3), "Cảm ơn": w(5, 4, 2, 5e6, 600e3), "Xin lỗi": w(4, 3, 2, -500, 7200e3), "Xin phép": w(3, 2, 1, 4e6, 9000e3), Tôi: w(2, 2, 2, 8e6, 86400e3), "Bạn thân": w(3, 1, 0, -200, 90000e3) },
      streak: 3, bestStreak: 7, score: 160,
      days: { [key(0)]: 5, [key(1)]: 6, [key(2)]: 5, [key(3)]: 2, [key(4)]: 5, [key(5)]: 3, [key(6)]: 5 },
      dailyGoal: 5, soundOn: false,
    })
  );
  localStorage.setItem("vsl-saved-v1", JSON.stringify(["Cảm ơn", "Chào", "Xin lỗi"]));
}

if (existsSync(join(root, "out", "data", "qipedc.json"))) throw new Error("out/ đang là bản web. Chạy npm run build:store trước.");
const y4m = join(tmpdir(), "vslv-store-camera.y4m");
execFileSync("python", [join(root, "scripts", "make_y4m.py"), join(root, "public", "samples", `${CAMERA_WORD}.mp4`), y4m, "--lead", "1", "--tail", "2"], { stdio: "inherit" });

const server = spawn("npx", ["serve", join(root, "out"), "-l", String(PORT), "--no-clipboard"], { shell: true, stdio: "ignore" });
const waitUp = async () => {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Không khởi động được máy chủ tĩnh");
};

try {
  await waitUp();
  const browser = await chromium.launch({
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`],
  });
  for (const d of DEVICES) {
    const out = join(root, "docs", "store", "screenshots", d.dir);
    mkdirSync(out, { recursive: true });
    const ctx = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: d.scale, locale: "vi-VN", isMobile: !!d.mobile, hasTouch: true, permissions: ["camera"] });
    await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    for (const [name, path] of SHOTS) {
      await page.goto(base + path);
      await page.waitForLoadState("networkidle").catch(() => {});
      // chờ video hiện khung hình thật (không chụp khung đen)
      await page.evaluate(async () => {
        const vids = [...document.querySelectorAll("video")].filter((v) => v.getBoundingClientRect().top < innerHeight);
        await Promise.all(vids.map((v) => (v.readyState >= 3 ? 0 : new Promise((r) => { v.addEventListener("loadeddata", r, { once: true }); setTimeout(r, 8000); }))));
      });
      await page.waitForTimeout(1200);
      if (name.includes("camera")) {
        await page.getByRole("button", { name: "Làm trước camera" }).click();
        await page.getByRole("button", { name: "Ở lại từ này" }).waitFor({ timeout: 90_000 }); // chỉ hiện khi app báo đúng
        await page.waitForTimeout(1200); // app tự sang từ kế sau 3 giây
      }
      await page.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 92 });
      console.log(d.dir, name);
    }
    await ctx.close();
  }
  await browser.close();
} finally {
  server.kill();
}
