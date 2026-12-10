import { test, expect } from "@playwright/test";
import { CLEAR_LEAD_MIN, CLEAR_LEAD_RATIO, CONFIDENCE_THRESHOLD, WORD_THRESHOLDS } from "../../lib/constants";
import { isCorrect, pickForTarget } from "../../lib/verdict";

/** Chấm một lần ký khi đang tập từ `target` (lib/verdict.ts). */
const p = (label: string, confidence: number) => ({ label, confidence });

test("đúng từ và qua ngưỡng thì Đúng", () => {
  const r = pickForTarget([p("Chào", 0.54), p("Chậm lại", 0.07), p("Trưa", 0.05)], "Chào");
  expect(r?.label).toBe("Chào");
  expect(isCorrect(r, "Chào")).toBe(true);
});

test("dưới ngưỡng nhưng đứng đầu RÕ RÀNG thì vẫn Đúng (ca người dùng báo: Chào 35%, từ thứ hai xa phía sau)", () => {
  expect(0.35).toBeLessThan(CONFIDENCE_THRESHOLD);
  const r = pickForTarget([p("Chào", 0.35), p("Chậm lại", 0.1), p("Trưa", 0.06)], "Chào");
  expect(isCorrect(r, "Chào")).toBe(true);
});

test("dưới ngưỡng và sát nút với từ khác thì Chưa đúng", () => {
  const second = 0.3;
  const first = Math.min(CONFIDENCE_THRESHOLD - 0.01, second * CLEAR_LEAD_RATIO - 0.01);
  const r = pickForTarget([p("Chào", first), p("Chậm lại", second), p("Trưa", 0.05)], "Chào");
  expect(r?.label).toBe("Chào");
  expect(isCorrect(r, "Chào")).toBe(false);
});

test("đứng đầu rõ ràng nhưng điểm quá thấp thì Chưa đúng", () => {
  const r = pickForTarget([p("Chào", CLEAR_LEAD_MIN - 0.01), p("Chậm lại", 0.02), p("Trưa", 0.01)], "Chào");
  expect(isCorrect(r, "Chào")).toBe(false);
});

test("từ đang tập đứng thứ hai sát nút: được chọn để hiển thị, nhưng phải qua ngưỡng mới Đúng", () => {
  const low = pickForTarget([p("Chậm lại", 0.38), p("Chào", 0.3), p("Trưa", 0.05)], "Chào");
  expect(low?.label).toBe("Chào");
  expect(isCorrect(low, "Chào")).toBe(false);
  const high = pickForTarget([p("Chậm lại", 0.46), p("Chào", 0.42), p("Trưa", 0.02)], "Chào");
  expect(isCorrect(high, "Chào")).toBe(true);
});

test("model chọn từ khác hẳn thì trả về từ đó và Chưa đúng", () => {
  const r = pickForTarget([p("Trưa", 0.7), p("Chào", 0.1), p("Chậm lại", 0.05)], "Chào");
  expect(r?.label).toBe("Trưa");
  expect(isCorrect(r, "Chào")).toBe(false);
});

test("ngưỡng riêng của từ vẫn có tác dụng", () => {
  const th = WORD_THRESHOLDS["Xe đạp"];
  // sát nút với từ thứ hai → chỉ còn ngưỡng tuyệt đối quyết định
  expect(isCorrect(pickForTarget([p("Xe đạp", th + 0.01), p("Xe máy", th - 0.02)], "Xe đạp"), "Xe đạp")).toBe(true);
  expect(isCorrect(pickForTarget([p("Xe đạp", th - 0.01), p("Xe máy", th - 0.02)], "Xe đạp"), "Xe đạp")).toBe(false);
});

test("không có từ đang tập thì trả về từ đứng đầu; danh sách rỗng thì null", () => {
  expect(pickForTarget([p("Trưa", 0.7), p("Chào", 0.1)])?.label).toBe("Trưa");
  expect(pickForTarget([], "Chào")).toBeNull();
  expect(isCorrect(null, "Chào")).toBe(false);
});

test("kết quả tự ghi nhận (không có điểm từ thứ hai) vẫn chấm theo ngưỡng", () => {
  expect(isCorrect(p("Chào", 1), "Chào")).toBe(true);
  expect(isCorrect(p("Chào", 0.35), "Chào")).toBe(false);
});
