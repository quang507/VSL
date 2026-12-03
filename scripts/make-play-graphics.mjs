// Tạo đồ hoạ Google Play còn thiếu ngoài ảnh chụp màn hình, vào docs/store/play/:
//   feature-graphic-1024x500.png  ảnh bìa (bắt buộc; JPEG hoặc PNG 24-bit KHÔNG có kênh alpha, đúng 1024×500)
// (Biểu tượng 512×512 cho Play do scripts/make_icons.py tạo: docs/store/play/icon-512.png.)
// Ảnh bìa dựng từ tài sản thương hiệu sẵn có (logo, phông chữ của app) và hai ảnh chụp màn hình điện thoại,
// nên phải chụp ảnh màn hình trước:
//   npm run build && npm run store:screenshots && node scripts/make-play-graphics.mjs
//   PW_CHANNEL=chrome  dùng Chrome cài sẵn khi máy chưa có Chromium của Playwright
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "docs", "store", "play");
mkdirSync(out, { recursive: true });
const uri = (mime, ...p) => `data:${mime};base64,${readFileSync(join(root, ...p)).toString("base64")}`;
const font = (family, file, range) =>
  `@font-face{font-family:'${family}';src:url(${uri("font/woff2", "app", "fonts", file)}) format('woff2');font-weight:200 1000;unicode-range:${range}}`;
const VI = "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB";
const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

const shot = (name) => uri("image/jpeg", "docs", "store", "screenshots", "android-phone", `${name}.jpg`);
const html = `<!doctype html><meta charset="utf-8"><style>
${font("Baloo 2", "baloo-2-latin-wght-normal.woff2", LATIN)}
${font("Baloo 2", "baloo-2-vietnamese-wght-normal.woff2", VI)}
${font("Nunito", "nunito-latin-wght-normal.woff2", LATIN)}
${font("Nunito", "nunito-vietnamese-wght-normal.woff2", VI)}
*{box-sizing:border-box;margin:0}
body{width:1024px;height:500px;overflow:hidden;position:relative;background:#f4f8ff;font-family:'Nunito',sans-serif;color:#1e2e5c}
.blob{position:absolute;border-radius:50%}
.b1{width:620px;height:620px;right:-150px;top:-90px;background:#cde1fd}
.b2{width:300px;height:300px;left:-120px;bottom:-170px;background:#ffecb0}
.b3{width:120px;height:120px;left:470px;top:-50px;background:#ffecb0}
.copy{position:absolute;left:64px;top:50%;transform:translateY(-50%);width:500px}
.logo{display:block;width:250px;height:auto;margin-left:-20px;clip-path:inset(0 0 21% 0);margin-bottom:-18px}
h1{font:800 44px/1.1 'Baloo 2',sans-serif;letter-spacing:-.5px}
h1 span{color:#2c63c4}
.chips{display:flex;gap:9px;margin-top:20px}
.chip{font:800 15.5px/1 'Nunito',sans-serif;white-space:nowrap;padding:11px 15px;border-radius:999px;background:#fff;color:#1e2e5c;box-shadow:0 3px 0 rgba(30,46,92,.12)}
.chip.y{background:#fccf48}
.phone{position:absolute;border-radius:34px;padding:8px;background:#1e2e5c;box-shadow:0 22px 44px rgba(30,46,92,.28)}
.phone img{display:block;width:100%;border-radius:26px}
.p1{width:214px;left:596px;top:92px;transform:rotate(-7deg)}
.p2{width:246px;left:748px;top:46px;transform:rotate(5deg)}
</style>
<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>
<div class="copy">
  <img class="logo" src="${uri("image/png", "public", "img", "logo.png")}">
  <h1>Học ngôn ngữ ký hiệu<br><span>ngay trên điện thoại</span></h1>
  <div class="chips"><span class="chip">Xem người thật ký</span><span class="chip">Ký trước camera</span><span class="chip y">Chấm ngay</span></div>
</div>
<div class="phone p1"><img src="${shot("1-lo-trinh")}"></div>
<div class="phone p2"><img src="${shot("2-xem-mau")}"></div>`;

const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
try {
  // Ảnh bìa: nền đặc nên PNG ra không có kênh alpha
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  await page.screenshot({ path: join(out, "feature-graphic-1024x500.png"), type: "png" });
  console.log("feature-graphic-1024x500.png");

} finally {
  await browser.close();
}
