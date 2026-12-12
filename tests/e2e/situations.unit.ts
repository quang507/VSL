import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SITUATIONS } from "../../lib/situations";

const labels: string[] = JSON.parse(readFileSync("public/labels.json", "utf8"));

test("mọi đáp án và lựa chọn sai đều có video mẫu, 4 lựa chọn khác nhau", () => {
  for (const s of SITUATIONS) {
    const all = [s.answer, ...s.wrong];
    for (const w of all) expect(labels, `"${w}" trong: ${s.text}`).toContain(w);
    expect(new Set(all).size, s.text).toBe(4);
  }
});

test("không lộ đáp án trong câu, không cảnh nào trùng, câu đủ ngắn", () => {
  for (const s of SITUATIONS) {
    expect(s.text.toLowerCase().split(/[\s,.?]+/).join(" "), s.text).not.toContain(` ${s.answer.toLowerCase()} `);
    expect(s.text.split(" ").length, s.text).toBeLessThanOrEqual(12);
  }
  expect(new Set(SITUATIONS.map((s) => s.text)).size).toBe(SITUATIONS.length);
  expect(new Set(SITUATIONS.map((s) => s.answer)).size, "mỗi từ một cảnh").toBe(SITUATIONS.length);
});
