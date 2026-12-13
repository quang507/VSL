// Service worker cho bản Web/PWA: cho phép dùng offline mà KHÔNG phục vụ nội dung cũ sai cách.
// Chiến lược:
//  - HTML (điều hướng) + dữ liệu/model (labels.json, qipedc.json, /models/): network-first → có mạng
//    thì luôn mới, mất mạng mới lấy bản đã cache.
//  - Asset tĩnh bất biến (_next, video mẫu, mediapipe, icon, font, ảnh): cache-first (stale-while-revalidate).
//  - Bản đóng gói Capacitor (chạy ở localhost) KHÔNG đụng tới — để WebView tự phục vụ asset trong app.
// Đổi CACHE khi cần dọn cache cũ của người dùng.
const CACHE = "vslv-v2";

// Các màn nạp sẵn lúc cài, để mất mạng vẫn mở được cả màn chưa vào bao giờ
const PAGES = ["", "luyen-tap/", "tu-dien/", "tu-dien/tu/", "tu-dien/luyen/", "ho-so/", "cai-dat/", "lesson/", "hoc/", "practice/", "quiz/", "the-ghi-nho/", "do-nguoi-than/", "tinh-huong/", "cau/", "cau/luyen/", "dich/", "chao-mung/", "quyen-rieng-tu/"];

async function precache() {
  const c = await caches.open(CACHE);
  const assets = new Set(["labels.json", "img/faces.webp"].map((p) => new URL(p, self.registration.scope).href));
  await Promise.all(
    PAGES.map(async (p) => {
      const url = new URL(p, self.registration.scope).href;
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) return;
      for (const m of (await res.clone().text()).matchAll(/"([^"]*\/_next\/static\/[^"\\]+)"/g)) assets.add(new URL(m[1], url).href);
      await c.put(url, res);
    })
  );
  await Promise.all([...assets].map((u) => fetch(u).then((r) => r.ok && c.put(u, r)).catch(() => {})));
}

self.addEventListener("install", (e) => {
  self.skipWaiting();
  if (!isNative) e.waitUntil(precache().catch(() => {})); // nạp sẵn hỏng thì vẫn cài, dùng tới đâu lưu tới đó
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// App đóng gói native → bỏ qua hoàn toàn, tránh can thiệp việc phục vụ asset trong gói.
// Capacitor chạy ở localhost (scheme https trên Android, capacitor:// trên iOS) hoặc file:// → chặn cả hai lớp.
const isNative =
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1" ||
  /^(capacitor|ionic|file)/.test(self.location.protocol);

const STATIC_RE = /\/_next\/|\/samples\/|\/mediapipe\/|\/icons\/|\/img\/|\/fonts\/|\.(?:js|css|woff2?|png|jpg|jpeg|webp|svg|mp4|task|tflite|wasm)$/i;
const FRESH_RE = /labels\.json|qipedc\.json|\/models\//i;

/** Lưu một bản sao. PHẢI clone ngay, trước khi trả res về trang: clone sau thì nội dung đã bị trang đọc mất,
 *  lệnh lưu lỗi âm thầm và bộ nhớ offline rỗng (đúng lỗi của bản v1). Chỉ lưu bản đủ (200), không lưu mẩu 206. */
function keep(req, res) {
  if (res.status !== 200) return;
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
}

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) {
    // file có mã băm trong tên thì không bao giờ đổi; file khác thì cập nhật ngầm cho lần sau
    if (!req.url.includes("/_next/static/")) fetch(req).then((r) => keep(req, r)).catch(() => {});
    return cached;
  }
  const res = await fetch(req);
  keep(req, res);
  return res;
}

/** Tải nguyên video rồi giữ lại (nếu chưa có) */
async function keepVideo(url) {
  try {
    if (await caches.match(url)) return;
    const r = await fetch(url);
    if (r.status === 200) await (await caches.open(CACHE)).put(url, r);
  } catch {}
}

// Trang báo video nào vừa xem (lib/keepOffline.ts)
self.addEventListener("message", (e) => {
  const url = e.data && e.data.keep;
  if (!isNative && typeof url === "string" && url.startsWith(self.registration.scope) && url.endsWith(".mp4")) e.waitUntil(keepVideo(url));
});

/** Video: trình duyệt xin từng đoạn (Range). Giữ một bản đủ rồi tự cắt đoạn; Safari không chịu phát nếu nhận 200. */
async function video(e) {
  const req = e.request;
  const full = await caches.match(req.url);
  if (!full) {
    e.waitUntil(keepVideo(req.url));
    return fetch(req);
  }
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  if (!range) return full;
  const buf = await full.arrayBuffer();
  const start = range[1] ? Number(range[1]) : Math.max(0, buf.byteLength - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), buf.byteLength - 1) : buf.byteLength - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${buf.byteLength}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { "Content-Type": full.headers.get("Content-Type") || "video/mp4", "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" },
  });
}

async function networkFirst(req) {
  try {
    const res = await fetch(req);
    keep(req, res);
    return res;
  } catch (err) {
    const nav = req.mode === "navigate";
    const cached = await caches.match(req, { ignoreSearch: nav }); // /practice/?word=… dùng chung một trang
    if (cached) return cached;
    if (nav) {
      const shell = await caches.match(self.registration.scope);
      if (shell) return shell;
    }
    throw err;
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (isNative || req.method !== "GET") return; // để trình duyệt/WebView xử lý như thường
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // không cache cross-origin (vd. video từ điển QIPEDC)

  if (req.mode === "navigate" || FRESH_RE.test(url.pathname)) {
    e.respondWith(networkFirst(req));
  } else if (/\.mp4$/i.test(url.pathname)) {
    e.respondWith(video(e));
  } else if (STATIC_RE.test(url.pathname)) {
    e.respondWith(cacheFirst(req));
  }
});
