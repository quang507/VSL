import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { CONFIDENCE_THRESHOLD, WORD_THRESHOLDS, wordThreshold } from "../../lib/constants";

/** Ngưỡng riêng cho những từ model nhận đúng nhưng điểm vốn thấp (xem lib/constants.ts). */
const labels: string[] = JSON.parse(readFileSync("public/labels.json", "utf8"));

test("từ không có ngưỡng riêng dùng ngưỡng chung", () => {
  expect(wordThreshold("Chào")).toBe(CONFIDENCE_THRESHOLD);
  expect(wordThreshold("từ không có trong model")).toBe(CONFIDENCE_THRESHOLD);
});

test("từ có ngưỡng riêng dùng đúng ngưỡng đó", () => {
  expect(wordThreshold("Cách ly")).toBe(WORD_THRESHOLDS["Cách ly"]);
  expect(wordThreshold("Cách ly")).toBeLessThan(CONFIDENCE_THRESHOLD);
});

test("mọi ngưỡng riêng đều gắn với một nhãn có thật và chỉ HẠ ngưỡng, không dưới 0,2", () => {
  for (const [word, th] of Object.entries(WORD_THRESHOLDS)) {
    // gõ sai dấu / khác chuẩn Unicode thì ngưỡng riêng âm thầm không có tác dụng
    expect(labels, `"${word}" không có trong public/labels.json`).toContain(word);
    expect(th).toBeLessThan(CONFIDENCE_THRESHOLD);
    expect(th).toBeGreaterThanOrEqual(0.2);
  }
});

test("không hạ ngưỡng cho từ mà động tác của từ khác hay bị nhận nhầm thành nó", () => {
  // đo 03/12/2026: video "Ăn" ra "Uống 36%" → hạ ngưỡng "Uống" sẽ chấm đạt cho người ký "Ăn"
  expect(WORD_THRESHOLDS["Uống"]).toBeUndefined();
  // video "Xe máy" ra "Xe đạp 33–34%" → ngưỡng "Xe đạp" phải cao hơn mức đó
  expect(wordThreshold("Xe đạp")).toBeGreaterThan(0.34);
});
