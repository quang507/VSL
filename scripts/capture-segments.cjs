// Phát video mẫu của TỪNG từ vào camera giả ở màn Luyện tập (chế độ tự chấm) và lưu lại đúng những đoạn đặc trưng
// app đưa vào model (window.__vslSegments), để chấm lại bằng scripts/calibrate-verdict.cjs với mọi luật chấm.
// Cần dev server ở cổng 3000, Chrome đã cài và ffmpeg. Chạy từ thư mục gốc của repo:
//   node scripts/capture-segments.cjs full .eval/segments/full 4
// Kiểu khung: full = thấy cả người · close = ngồi sát máy, chỉ thấy từ ngực trở lên (tay đặt trước bụng ra ngoài khung)
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { chromium } = require(require.resolve("@playwright/test", { paths: [process.cwd()] }));

const KIND = process.argv[2] || "full";
const OUT = process.argv[3];
const JOBS = Number(process.argv[4] || 4);
const BASE = "http://localhost:3000";
const TMP = path.resolve(".eval/y4m");
fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
const FILTER = { full: "scale=540:540,pad=960:540:210:0", close: "crop=448:252:0:0,scale=960:540" };
const words = fs.readdirSync("public/samples").filter((f) => f.endsWith(".mp4")).map((f) => f.slice(0, -4));

async function one(word, n) {
  const dst = path.join(OUT, `${word}.json`);
  if (fs.existsSync(dst)) return;
  const y4m = path.join(TMP, `job-${n}.y4m`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `public/samples/${word}.mp4`, "-vf",
    `${FILTER[KIND]},tpad=start_mode=clone:start_duration=1:stop_mode=clone:stop_duration=2,fps=24`, "-pix_fmt", "yuv420p", y4m]);
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["camera"], locale: "vi-VN" });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__vslSegments = [];
      localStorage.setItem("vsl-profile-v1", JSON.stringify({ name: "Thử", region: "hcm", onboarded: true, vibrate: false, flash: false, slowVideo: false, autoSign: true, cameraIntroSeen: true }));
    });
    await page.goto(`${BASE}/practice/?word=${encodeURIComponent(word)}`);
    await page.getByRole("button", { name: /Làm trước camera/ }).click();
    const end = Date.now() + 40000;
    let first = 0;
    let segs = [];
    while (Date.now() < end) {
      segs = await page.evaluate(() => window.__vslSegments);
      if (segs.length && !first) first = Date.now();
      if (segs.length >= 2 || (first && Date.now() - first > 9000)) break;
      await page.waitForTimeout(300);
    }
    fs.writeFileSync(dst, JSON.stringify(segs.map((s) => s.map((f) => f.map((x) => Math.round(x * 1e5) / 1e5)))));
    console.log(`${word}: ${segs.length} đoạn`);
  } finally {
    await browser.close();
    fs.rmSync(y4m, { force: true });
  }
}

(async () => {
  const queue = [...words];
  await Promise.all(Array.from({ length: JOBS }, async (_, n) => {
    while (queue.length) {
      const w = queue.shift();
      try { await one(w, n); } catch (e) { console.log(`${w}: LỖI ${String(e).slice(0, 120)}`); }
    }
  }));
  console.log("XONG", KIND, fs.readdirSync(OUT).length, "file");
})();
