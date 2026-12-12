// Chia sẻ và lưu file, chạy được cả trên web lẫn bản cài.
// Bản cài Android: WebView không có navigator.share và bỏ qua file tải bằng <a download>, nên đi qua plugin riêng
// (android/app/src/main/java/vn/vslv/app/VslvPlugin.java). iOS có sẵn navigator.share trong WebView.
import { Capacitor, registerPlugin } from "@capacitor/core";

/** Địa chỉ công khai của app. Trong bản cài, window.location là https://localhost nên gửi đi không ai mở được. */
export const WEB_URL = "https://quang507.github.io/VSL";

interface VslvNative {
  shareText(o: { title: string; text: string }): Promise<void>;
  saveText(o: { name: string; content: string }): Promise<{ saved: boolean }>;
  openSettings(): Promise<void>;
}
const Native = registerPlugin<VslvNative>("Vslv");
export const isAndroidApp = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("Vslv");

/** Link mở được trên máy người khác tới đúng trang đang xem */
export function publicUrl(loc: { origin: string; pathname: string; search: string; href: string }, native = Capacitor.isNativePlatform()): string {
  return native ? `${WEB_URL}${loc.pathname}${loc.search}` : loc.href;
}

/** shared = đã mở bảng chia sẻ (hoặc người dùng tự đóng) · copied = đã chép vào bộ nhớ tạm · failed = không làm được */
export async function share(o: { title: string; text: string; url: string }): Promise<"shared" | "copied" | "failed"> {
  if (isAndroidApp()) {
    try {
      await Native.shareText({ title: o.title, text: `${o.text}\n${o.url}` });
      return "shared";
    } catch {
      /* thử cách dưới */
    }
  }
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(o);
      return "shared";
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") return "shared"; // người dùng tự đóng bảng chia sẻ
    }
  }
  try {
    await navigator.clipboard.writeText(`${o.text}\n${o.url}`);
    return "copied";
  } catch {
    return "failed";
  }
}

/** Lưu một file chữ ra máy. Trả về false khi người dùng huỷ hoặc không lưu được. */
export async function saveTextFile(name: string, content: string): Promise<boolean> {
  if (isAndroidApp()) return (await Native.saveText({ name, content })).saved;
  if (Capacitor.getPlatform() === "ios") {
    const file = new File([content], name, { type: "application/json" });
    if (!navigator.canShare?.({ files: [file] })) return false;
    try {
      await navigator.share({ files: [file] }); // iOS: bảng chia sẻ có mục "Lưu vào Tệp"
      return true;
    } catch {
      return false;
    }
  }
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // thu hồi ngay thì Safari tải ra file rỗng
  return true;
}

/** Mở trang quyền của app trong Cài đặt Android: từ chối camera 2 lần thì Android không hỏi lại nữa. */
export const openAppSettings = () => Native.openSettings();
