"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { asset } from "./base";
import { LABELS_URL, MODEL_PARTNERS, MODEL_URL } from "./constants";

// Bộ nhận diện nặng khoảng 12 MB: lần đầu mở camera trên web phải chờ gần 20 giây.
// Tải sẵn trong lúc người học còn xem mẫu hoặc trả lời câu hỏi thì tới lượt camera là dùng được luôn.
const models = [MODEL_URL, ...(MODEL_PARTNERS[MODEL_URL] ?? [])];
const FILES = [
  asset("/mediapipe/wasm/vision_wasm_internal.js"),
  asset("/mediapipe/wasm/vision_wasm_internal.wasm"),
  asset("/mediapipe/hand_landmarker.task"),
  asset("/mediapipe/blaze_face_short_range.tflite"),
  LABELS_URL,
  ...models,
  ...models.map((u) => u.replace("model.json", "group1-shard1of1.bin")),
];
const got = new Set<string>();

/** `on` = màn này sắp cần camera nhưng chưa mở. Mở rồi thì thôi, để camera tự tải phần còn lại. */
export function usePrefetchCamera(on: boolean) {
  useEffect(() => {
    const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!on || net?.saveData || Capacitor.isNativePlatform()) return; // app cài máy có sẵn file; máy bật tiết kiệm dữ liệu thì không tải trước
    let stop = false;
    const run = async () => {
      for (const url of FILES) {
        if (stop) return;
        if (got.has(url)) continue;
        try {
          const r = await fetch(url, { priority: "low" } as RequestInit);
          await r.arrayBuffer(); // đọc hết thì trình duyệt mới lưu lại
          if (r.ok) got.add(url);
        } catch {
          return; // mất mạng: thôi, lúc mở camera sẽ tải và báo lỗi như cũ
        }
      }
    };
    const t = setTimeout(run, 2000); // nhường đường cho video đầu tiên
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [on]);
}
