/** Nhờ service worker giữ video này để xem lúc mất mạng. Phải báo riêng vì Chrome dùng lại video đã tải trong phiên mà
 *  không hỏi lại mạng, nên service worker không thấy để lưu. Chờ `ready` để video xem ngay lần mở đầu cũng được giữ.
 *  Bản cài không đăng ký service worker thì `ready` không bao giờ xong, không làm gì. */
export function keepOffline(url: string | undefined) {
  if (!url || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ keep: url.split("#")[0] })).catch(() => {});
}
