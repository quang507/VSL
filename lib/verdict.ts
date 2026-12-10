// Chấm một lần ký khi người dùng đang tập MỘT từ đã biết (màn Luyện tập, Kiểm tra).
import type { Prediction } from "./classifier";
import { CLEAR_LEAD_MIN, CLEAR_LEAD_RATIO, wordThreshold } from "./constants";

/** Kết quả đã chọn cho từ đang tập, kèm điểm của từ KHÁC cao nhất (để biết nó đứng đầu rõ đến đâu) */
export interface Verdict extends Prediction {
  runnerUp?: number;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Từ top-k của model chọn ra kết quả để báo. Từ đang tập được ưu tiên khi nó đứng đầu hoặc sát nút
 *  (≥ 0,2 và kém từ đứng đầu không quá 0,15): hai ký hiệu gần giống nhau thì coi như người dùng ký từ đang tập. */
export function pickForTarget(top: Prediction[], target?: string): Verdict | null {
  if (!top.length) return null;
  const first = top[0];
  if (target) {
    const match = top.find((c) => same(c.label, target));
    if (match === first) return { ...first, runnerUp: top[1]?.confidence ?? 0 };
    if (match && match.confidence >= 0.2 && first.confidence - match.confidence <= 0.15) return { ...match, runnerUp: first.confidence };
  }
  return { ...first, runnerUp: top[1]?.confidence ?? 0 };
}

/** Lần ký này có được tính là ĐÚNG từ `target` không.
 *  Qua ngưỡng tuyệt đối của từ đó, HOẶC đứng đầu rõ ràng: model 100 nhãn (label smoothing, gộp hai model) hay cho
 *  từ đúng 30–39% trong khi từ thứ hai chỉ 5–15%; đòi 40% thì chính video mẫu cũng trượt (xem lib/constants.ts). */
export function isCorrect(pred: Verdict | null | undefined, target: string): boolean {
  if (!pred || !same(pred.label, target)) return false;
  if (pred.confidence >= wordThreshold(target)) return true;
  return pred.runnerUp !== undefined && pred.confidence >= CLEAR_LEAD_MIN && pred.confidence >= CLEAR_LEAD_RATIO * pred.runnerUp;
}
