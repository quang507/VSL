import { test, expect } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { shuffle } from "../../lib/shuffle";

test("đáp án đúng rơi đều vào 4 ô, không dồn vào ô nào", () => {
  const N = 40_000;
  const c = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) c[shuffle(["đúng", "a", "b", "c"]).indexOf("đúng")]++;
  for (const x of c) expect(Math.abs(x / N - 0.25)).toBeLessThan(0.02);
});

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const src = ["app", "components", "lib"].flatMap(walk).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => ({ f, t: readFileSync(f, "utf8") }));

test("không xáo trộn bằng sort ngẫu nhiên (lệch về hai góc)", () => {
  expect(src.filter((s) => /sort\(\(\) => Math\.random/.test(s.t)).map((s) => s.f)).toEqual([]);
});

test("mọi kiểu nút và biến màu đang dùng đều có khai báo", () => {
  const all = src.map((s) => s.t).join("\n");
  const css = src.filter((s) => s.f.endsWith(".css")).map((s) => s.t).join("\n");
  const btn = [...new Set(all.match(/(?<=["`\s])btn--[a-z]+/g))].filter((c) => !css.includes(`.${c}`));
  const vars = [...new Set([...all.matchAll(/var\((--[\w-]+)\s*\)/g)].map((m) => m[1]))].filter((v) => !new RegExp(`${v}["\`]?\\s*[:,\\]]`).test(all));
  expect({ btn, vars }).toEqual({ btn: [], vars: [] });
});
