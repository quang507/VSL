import { test, expect } from "@playwright/test";
import { BELLY_BELOW_FACE, computeHint, needsStepBack } from "../../lib/hint";
import { createFaceTracker } from "../../lib/faceTracker";
import type { HandResult } from "../../lib/landmarks";

/** Nhắc tư thế trên khung camera (lib/hint.ts). Toạ độ mặt: x theo bề rộng khung, y đã nhân cao/rộng. */
const WIDE = 9 / 16; // webcam 16:9
const TALL = 16 / 9; // điện thoại cầm dọc

const hand = (cx: number, cy: number, size = 0.2): HandResult => ({
  label: "Right",
  score: 1,
  points: Array.from({ length: 21 }, (_, i) => ({ x: cx + ((i % 5) / 4 - 0.5) * size, y: cy + (Math.floor(i / 5) / 4 - 0.5) * size, z: 0 })),
});

test("thấy từ đầu tới bụng thì không nhắc lùi", () => {
  // video mẫu: mặt ở 1/4 trên, bề ngang ~17% khung vuông
  expect(needsStepBack({ cx: 0.5, cy: 0.25, w: 0.17 }, 1)).toBe(false);
  // webcam 16:9, người đứng lùi: mặt nhỏ
  expect(needsStepBack({ cx: 0.5, cy: 0.14, w: 0.1 }, WIDE)).toBe(false);
});

test("ngồi sát webcam (bụng ra ngoài khung) thì nhắc lùi ra", () => {
  // ảnh người dùng gửi 10/12/2026: mặt rộng ~20% khung 16:9, nằm giữa khung
  expect(needsStepBack({ cx: 0.5, cy: 0.31, w: 0.2 }, WIDE)).toBe(true);
  // video mẫu cắt còn nửa trên (khung "close" của scripts/capture-segments.cjs)
  expect(needsStepBack({ cx: 0.5, cy: 0.25, w: 0.17 }, WIDE)).toBe(true);
});

test("đứng đủ xa nhưng camera chĩa quá cao (mặt ở đáy khung) cũng nhắc", () => {
  expect(needsStepBack({ cx: 0.5, cy: 0.45, w: 0.1 }, WIDE)).toBe(true);
});

test("điện thoại cầm dọc: khung cao nên mặt to hơn vẫn đủ chỗ cho bụng", () => {
  expect(needsStepBack({ cx: 0.5, cy: 0.45, w: 0.3 }, TALL)).toBe(false);
});

test("sát ranh giới thì không nhấp nháy: đang nhắc thì phải lùi dư ra mới thôi nhắc", () => {
  const w = 0.1;
  const edge = WIDE - BELLY_BELOW_FACE * w; // đúng ranh giới
  expect(needsStepBack({ cx: 0.5, cy: edge + 0.005, w }, WIDE, false)).toBe(true);
  expect(needsStepBack({ cx: 0.5, cy: edge - 0.005, w }, WIDE, false)).toBe(false);
  expect(needsStepBack({ cx: 0.5, cy: edge - 0.005, w }, WIDE, true)).toBe(true);
  expect(needsStepBack({ cx: 0.5, cy: edge - 0.06, w }, WIDE, true)).toBe(false);
});

test("chưa dò được mặt thì không nhắc lùi", () => {
  expect(needsStepBack(null, WIDE)).toBe(false);
  expect(needsStepBack(undefined, WIDE)).toBe(false);
});

test("computeHint: ngồi quá sát được nhắc TRƯỚC mọi thứ khác, kể cả khi chưa thấy tay", () => {
  const near = { cx: 0.5, cy: 0.25, w: 0.2 }; // đỉnh đầu sát mép trên
  expect(computeHint([], near, WIDE)).toBe("torso");
  expect(computeHint([hand(0.5, 0.3)], near, WIDE)).toBe("torso");
});

test("computeHint: đầu ở giữa khung, trên đầu trống nhiều thì nhắc gập màn hình, chưa vội bắt lùi", () => {
  const desk = { cx: 0.5, cy: 0.32, w: 0.165 }; // ảnh người dùng gửi 13/12/2026, từ "Chào"
  expect(computeHint([], desk, WIDE)).toBe("tilt");
  expect(computeHint([], { ...desk, cy: 0.24 }, WIDE)).toBe("torso"); // gập hết cỡ mà vẫn thiếu bụng: giờ mới lùi
  // sát ranh giới: đang nhắc gập thì giữ câu đó thêm một đoạn, không nhảy qua nhảy lại
  expect(computeHint([], { cx: 0.5, cy: 0.235, w: 0.165 }, WIDE)).toBe("torso");
  expect(computeHint([], { cx: 0.5, cy: 0.235, w: 0.165 }, WIDE, "tilt")).toBe("tilt");
});

test("computeHint: không có mặt (model câu giao tiếp) thì giữ luật cũ theo bàn tay", () => {
  expect(computeHint([])).toBe("none");
  expect(computeHint([hand(0.5, 0.5)])).toBe("ok");
  expect(computeHint([hand(0.05, 0.5)])).toBe("edge");
  expect(computeHint([hand(0.5, 0.5, 0.7)])).toBe("close");
  expect(computeHint([hand(0.5, 0.5, 0.08)])).toBe("far");
});

test("computeHint: khung đủ rộng thì vẫn xét bàn tay như cũ", () => {
  const far = { cx: 0.5, cy: 0.14, w: 0.1 };
  expect(computeHint([], far, WIDE)).toBe("none");
  expect(computeHint([hand(0.5, 0.3)], far, WIDE)).toBe("ok");
});

test("faceTracker.recent: theo kịp khi người dùng vừa lùi ra, không đợi hết cửa sổ 10 giây", () => {
  const t = createFaceTracker();
  expect(t.recent()).toBeNull();
  for (let i = 0; i < 200; i++) t.push({ cx: 0.5, cy: 0.31, w: 0.2 }); // ngồi sát khá lâu
  for (let i = 0; i < 15; i++) t.push({ cx: 0.5, cy: 0.14, w: 0.1 }); // vừa lùi ra
  expect(t.ref()!.w).toBeCloseTo(0.2); // mốc để tính đặc trưng vẫn ổn định
  expect(t.recent()!.w).toBeCloseTo(0.1); // nhưng nhắc tư thế thì theo vị trí hiện tại
});
