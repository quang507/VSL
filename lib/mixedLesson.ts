// Xếp câu hỏi cho bài học trộn (app/hoc): mỗi lượt 4 từ, xen kẽ xem mẫu, đoán nghĩa, chọn video, tình huống,
// ghép cặp rồi làm trước camera. Chỉ là hàm thuần, không đụng tới màn hình hay localStorage.
import type { Progress } from "./progress";
import { isLearned } from "./progress";
import type { Situation } from "./situations";
import { shuffle } from "./shuffle";

export const ROUND = 4;
const MAX_SCENES = 2; // còn lại hỏi thẳng bằng tên từ, để một lượt có đủ kiểu

export type Step =
  | { k: "intro"; w: string }
  | { k: "guess"; w: string; opts: string[] } // xem video, chọn từ
  | { k: "pick"; w: string; opts: string[]; text?: string } // có text: tình huống; không có: "Video nào là …"
  | { k: "match"; words: string[] }
  | { k: "cam"; w: string };

export type Question = Extract<Step, { k: "guess" | "pick" }>;

/** Từ cho lượt này: từ chưa thuộc theo thứ tự bài; thiếu thì thêm từ đã thuộc mà nhớ yếu nhất. */
export function pickWords(lessonWords: string[], p: Progress): string[] {
  const fresh = lessonWords.filter((w) => !isLearned(p, w));
  const known = shuffle(lessonWords.filter((w) => isLearned(p, w))).sort((a, b) => (p.words[a]?.box ?? 0) - (p.words[b]?.box ?? 0));
  return [...fresh, ...known].slice(0, ROUND);
}

/** `isNew`: từ chưa thuộc thì cho xem mẫu trước khi hỏi. `pool`: từ để thêm vào lựa chọn khi bài có ít hơn 4 từ. */
export function buildSteps(words: string[], isNew: (w: string) => boolean, scenes: Situation[], pool: string[]): Step[] {
  const fill = shuffle(pool.filter((w) => !words.includes(w))).slice(0, Math.max(0, ROUND - words.length));
  const opts = () => shuffle([...words, ...fill]);
  const steps: Step[] = [];
  // Xem hai từ rồi hỏi ngay hai từ đó, không bắt xem liền bốn video
  for (let i = 0; i < words.length; i += 2) {
    const pair = words.slice(i, i + 2);
    for (const w of pair) if (isNew(w)) steps.push({ k: "intro", w });
    for (const w of shuffle(pair)) steps.push({ k: "guess", w, opts: opts() });
  }
  const scene = new Map(shuffle(scenes.filter((s) => words.includes(s.answer))).slice(0, MAX_SCENES).map((s) => [s.answer, s]));
  for (const w of shuffle(words)) {
    const s = scene.get(w);
    steps.push(s ? { k: "pick", w, text: s.text, opts: shuffle([w, ...s.wrong]) } : { k: "pick", w, opts: opts() });
  }
  steps.push({ k: "match", words: [...words] });
  for (const w of words) steps.push({ k: "cam", w });
  return steps;
}

/** Câu sai thì hỏi lại một lần nữa, ngay trước phần camera. */
export function requeue(steps: Step[], q: Question): Step[] {
  const at = steps.findIndex((s) => s.k === "cam");
  const again: Step = { ...q, opts: shuffle(q.opts) };
  return at < 0 ? [...steps, again] : [...steps.slice(0, at), again, ...steps.slice(at)];
}
