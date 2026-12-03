import { test, expect } from "@playwright/test";
import { faceCrop, FACE_CROP } from "../../lib/faceCrop";

/**
 * Ô vuông quanh mặt đưa cho bộ dò mặt (xem lib/faceCrop.ts).
 * Bộ dò mặt báo khung mặt TO HƠN THẬT khi mặt nhỏ hơn ~14% cạnh dài của ảnh đưa vào
 * (đo 02/12/2026: webcam 16:9 → to gấp ~1,4–1,9 lần → "Chào" thành "Uống"/"Băn khoăn").
 * Nên luôn đo trong một ô vuông mà mặt chiếm 1/K cạnh, giống video vuông lúc train.
 */
const face = (cx: number, cy: number, width: number) => ({ cx, cy, width });

test("webcam ngang 16:9: ô vuông nhỏ hơn khung, mặt chiếm 1/K cạnh và nằm giữa ô", () => {
  const c = faceCrop(1280, 720, face(640, 200, 100));
  expect(c.s).toBe(FACE_CROP.K * 100);
  expect(c.x + c.s / 2).toBe(640);
  expect(c.y).toBe(0); // mặt gần mép trên: ô bị đẩy xuống cho nằm trọn trong khung
});

test("điện thoại dọc 9:16: ô không rộng hơn bề ngang khung", () => {
  const c = faceCrop(720, 1280, face(360, 400, 200));
  expect(c.s).toBe(720);
  expect(c.x).toBe(0);
  expect(c.y).toBe(400 - 360);
});

test("ô luôn nằm trọn trong khung, kể cả khi mặt sát mép", () => {
  for (const [w, h] of [[1280, 720], [640, 480], [480, 640], [448, 448]]) {
    for (const f of [face(5, 5, 60), face(w - 5, h - 5, 60), face(w / 2, h / 2, 400), face(w / 2, h / 2, 4)]) {
      const c = faceCrop(w, h, f);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.s).toBeLessThanOrEqual(w);
      expect(c.y + c.s).toBeLessThanOrEqual(h);
      expect(c.s).toBeGreaterThanOrEqual(Math.min(FACE_CROP.MIN_PX, w, h));
    }
  }
});

test("khung mặt đang bị báo to (mặt < MIN_RATIO cạnh ô): ô kế tiếp phải nhỏ lại", () => {
  // Mặt thật 60 px trong khung 1280×720; bộ dò chạm sàn nên báo ~0,145 × cạnh ô
  let est = 0.145 * 1280;
  let s = Infinity;
  for (let i = 0; i < 6; i++) {
    const c = faceCrop(1280, 720, face(640, 360, est));
    expect(c.s).toBeLessThanOrEqual(s);
    s = c.s;
    est = Math.max(60, 0.145 * c.s);
    if (est / c.s >= FACE_CROP.MIN_RATIO) break;
  }
  expect(est).toBe(60); // đã thu ô đủ nhỏ để đo được bề ngang thật
  expect(est / s).toBeGreaterThanOrEqual(FACE_CROP.MIN_RATIO);
});
