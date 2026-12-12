import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { needsTwoHands } from "../../lib/twoHands";
import { bothHandsRatio, buildFrameFeatures, type HandResult } from "../../lib/landmarks";

const hand = (label: "Left" | "Right", x: number): HandResult => ({ label, points: Array.from({ length: 21 }, (_, i) => ({ x: x + i * 0.005, y: 0.5 + i * 0.01, z: 0 })) });
const face = { cx: 0.5, cy: 0.2, w: 0.1 };

test("đếm đúng phần frame thấy đủ hai tay, cả model có mặt lẫn không", () => {
  const one = [hand("Right", 0.3)];
  const two = [hand("Right", 0.3), hand("Left", 0.6)];
  for (const f of [undefined, face] as const) {
    const seq = [one, two, two, one].map((h) => buildFrameFeatures(h, 1, f));
    expect(bothHandsRatio(seq)).toBe(0.5);
  }
  expect(bothHandsRatio([])).toBe(0);
});

test("danh sách từ hai tay: tên khớp nhãn, không nhắc oan từ một tay", () => {
  const labels: string[] = JSON.parse(readFileSync("public/labels.json", "utf8"));
  const listed = [...readFileSync("lib/twoHands.ts", "utf8").split("new Set([")[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  expect(listed.filter((w) => !labels.includes(w))).toEqual([]);
  expect(listed.every((w) => needsTwoHands(w))).toBe(true);
  for (const w of ["Chào", "Cảm ơn", "Mua", "Khóc", "Đầu"]) expect(needsTwoHands(w), w).toBe(false);
  expect(needsTwoHands(undefined)).toBe(false);
});
