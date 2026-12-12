/**
 * Bản cài (Capacitor) trả trang chủ index.html cho MỌI đường dẫn không có đuôi file. Nên tải lại ở /practice/?word=…
 * (nút "Thử lại" khi camera lỗi, hệ điều hành dựng lại WebView) là rơi về Lộ trình dù thanh địa chỉ vẫn ghi /practice/.
 * Script này chạy đầu tiên trong <head>, chỉ ở bản cài (localhost không có cổng):
 *   - đường dẫn không đuôi  → nạp đúng file /practice/index.html
 *   - đã ở …/index.html     → trả địa chỉ về dạng gọn trước khi Next khởi động
 * Kiểm bằng tests/e2e/native.spec.ts.
 */
export const NATIVE_ROUTE_SCRIPT = `(function(){var l=location;if(l.hostname!=="localhost"||l.port)return;var p=l.pathname,q=l.search+l.hash;if(/\\/index\\.html$/.test(p))history.replaceState(null,"",p.slice(0,-10)+q);else if(p!=="/"&&!/\\.[a-z0-9]+$/i.test(p))l.replace(p.replace(/\\/?$/,"/index.html")+q)})()`;
