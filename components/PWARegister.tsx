"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { asset } from "@/lib/base";
import { requestPersistentStorage } from "@/lib/backup";

// Đăng ký service worker (chỉ bản web) và xin giữ bền bộ nhớ
export default function PWARegister() {
  useEffect(() => {
    // App đóng gói Capacitor (iOS/Android) phục vụ asset từ trong gói → KHÔNG đăng ký service worker
    // (tránh mọi can thiệp của SW vào việc nạp asset native). SW chỉ dành cho bản Web/PWA.
    if (!Capacitor.isNativePlatform() && typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(asset("/sw.js")).catch(() => {
        /* bỏ qua nếu trình duyệt không hỗ trợ */
      });
    }

    // Xin giữ bền storage để tiến độ/streak/điểm Checkpoint không bị dọn khi máy đầy hoặc theo ITP iOS
    void requestPersistentStorage();
  }, []);
  return null;
}
