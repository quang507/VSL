import { test, expect } from "@playwright/test";
import { readFileSync, statSync } from "node:fs";
import { averageProbs } from "../../lib/ensemble";
import { MODEL_URL, MODEL_PARTNERS } from "../../lib/constants";

/** Model từ đơn chạy GỘP: lấy trung bình điểm của hai model train cùng dữ liệu (xem lib/constants.ts). */
test("trung bình điểm từng từ", () => {
  expect(averageProbs([[0.8, 0.2, 0], [0.4, 0.4, 0.2]]).map((x) => +x.toFixed(3))).toEqual([0.6, 0.3, 0.1]);
  expect(averageProbs([[0.7, 0.3]])).toEqual([0.7, 0.3]);
});

const dir = (url: string) => "public" + url.replace(/\/model\.json$/, "");
const spec = (url: string) => {
  const j = JSON.parse(readFileSync(`${dir(url)}/model.json`, "utf8"));
  const weights = j.weightsManifest.flatMap((g: { weights: { shape: number[] }[] }) => g.weights);
  const bytes = weights.reduce((n: number, w: { shape: number[] }) => n + 4 * w.shape.reduce((a, b) => a * b, 1), 0);
  return { shapes: weights.map((w: { shape: number[] }) => w.shape.join("x")), bytes };
};

test("model đi kèm có đủ file, đúng cỡ đầu vào/đầu ra như model chính", () => {
  const partners = MODEL_PARTNERS[MODEL_URL];
  expect(partners?.length).toBeGreaterThan(0);
  const labels: string[] = JSON.parse(readFileSync("public/labels.json", "utf8"));
  for (const url of partners) {
    expect(url).not.toBe(MODEL_URL);
    const s = spec(url);
    expect(s.shapes).toEqual(spec(MODEL_URL).shapes); // cùng kiến trúc: 136 số/khung, 100 từ
    expect(s.shapes[s.shapes.length - 1]).toBe(String(labels.length));
    expect(statSync(`${dir(url)}/group1-shard1of1.bin`).size).toBe(s.bytes);
  }
});
