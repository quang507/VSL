import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { buildLessons } from "../../lib/lessons";
import { buildSteps, pickWords, requeue, ROUND, type Question } from "../../lib/mixedLesson";
import { emptyProgress } from "../../lib/progress";
import { SITUATIONS } from "../../lib/situations";

const labels: string[] = JSON.parse(readFileSync("public/labels.json", "utf8"));
const lessons = buildLessons(labels);

test("mọi bài học đều xếp được lượt học đầy đủ", () => {
  for (const l of lessons) {
    const ws = pickWords(l.words, emptyProgress());
    expect(ws, l.title).toEqual(l.words.slice(0, ROUND));
    for (let n = 0; n < 20; n++) {
      const steps = buildSteps(ws, () => true, SITUATIONS, labels);
      for (const w of ws) {
        const at = (k: string) => steps.findIndex((s) => s.k === k && "w" in s && s.w === w);
        expect(at("intro")).toBeGreaterThanOrEqual(0);
        expect(at("guess"), "xem mẫu rồi mới hỏi").toBeGreaterThan(at("intro"));
        expect(at("pick")).toBeGreaterThan(at("guess"));
        expect(at("cam")).toBeGreaterThan(steps.findIndex((s) => s.k === "match"));
      }
      for (const s of steps)
        if (s.k === "guess" || s.k === "pick") {
          expect(new Set(s.opts).size, "4 lựa chọn khác nhau").toBe(4);
          expect(s.opts).toContain(s.w);
        }
      expect(steps.filter((s) => s.k === "pick" && s.text).length).toBeLessThanOrEqual(2);
    }
  }
});

test("ưu tiên từ chưa thuộc; từ đã thuộc thì không bắt xem lại mẫu", () => {
  const l = lessons.find((x) => x.id === "chao-hoi")!;
  const p = emptyProgress();
  for (const [i, w] of l.words.slice(0, 6).entries()) p.words[w] = { attempts: 1, correct: 1, box: i === 2 ? 1 : 3 };
  const ws = pickWords(l.words, p);
  expect(ws.slice(0, 2)).toEqual(l.words.slice(6));
  expect(ws[2], "thêm từ nhớ yếu nhất trước").toBe(l.words[2]);
  const steps = buildSteps(ws, (w) => !p.words[w], SITUATIONS, labels);
  expect(steps.filter((s) => s.k === "intro").map((s) => "w" in s && s.w)).toEqual(l.words.slice(6));
});

test("bài ít hơn 4 từ vẫn đủ 4 lựa chọn; câu sai được hỏi lại trước phần camera", () => {
  const steps = buildSteps(["Chào", "Xa"], () => true, [], labels);
  const q = steps.find((s) => s.k === "guess") as Question;
  expect(q.opts).toHaveLength(4);
  const again = requeue(steps, q);
  expect(again).toHaveLength(steps.length + 1);
  const cam = again.findIndex((s) => s.k === "cam");
  expect(again[cam - 1]).toMatchObject({ k: "guess", w: q.w });
});
