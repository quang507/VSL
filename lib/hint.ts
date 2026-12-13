// Nhắc tư thế hiển thị trên khung camera. Hàm thuần, không đụng camera, để thử được bằng test.
import type { HandResult } from "./landmarks";
import type { FaceRef } from "./faceTracker";

/** Bụng (nơi tay đặt và nhiều ký hiệu diễn ra) nằm ngoài đáy khung. tilt = trên đầu còn trống nhiều, chỉ cần chúc
 *  camera xuống · torso = trên đầu hết chỗ rồi, phải lùi ra */
export type Hint = "none" | "edge" | "close" | "far" | "ok" | "noface" | "torso" | "tilt";

// Cổ tay lúc nghỉ nằm dưới TÂM mặt bao nhiêu lần bề ngang mặt. Dữ liệu train (3.808 video, training/visign_diagnose.py):
// trung vị 2,29 ở khung đầu và 2,69 ở khung cuối. Model học với cả vùng này trong khung; đo 10/12/2026 bằng video
// mẫu cắt còn từ ngực trở lên: model chỉ chọn đúng từ 54% (thấy cả người: 89%) và 43/100 từ không chấm được.
export const BELLY_BELOW_FACE = 2.5;
// Đang nhắc thì phải lùi dư ra chừng này (đơn vị = bề rộng khung) mới thôi nhắc, để không nhấp nháy ở ranh giới
const STEP_BACK_SLACK = 0.04;

/** Bụng người dùng có nằm ngoài đáy khung không. face: x theo bề rộng khung, y đã nhân aspect (= cao/rộng). */
export function needsStepBack(face: FaceRef | null | undefined, aspect: number, wasAsking = false): boolean {
  if (!face) return false;
  const belly = face.cy + BELLY_BELOW_FACE * face.w;
  return belly > aspect - (wasAsking ? STEP_BACK_SLACK : 0);
}

// Trên đỉnh đầu (cao hơn tâm mặt một bề ngang mặt) còn trống quá chừng này chiều cao khung thì chúc máy xuống là
// thấy thêm được người. Đo 13/12/2026, 24 video mẫu dựng theo góc webcam của người dùng ngồi bàn (đầu giữa khung): để nguyên
// nhận đúng 3 từ, chỉ lùi 25% được 9, chỉ chúc máy được 16, cả hai được 20. Nên nhắc chúc máy TRƯỚC.
const HEADROOM = 0.14;
const HEADROOM_SLACK = 0.04; // đang nhắc chúc máy thì chúc dư một chút mới đổi câu nhắc

/** face/aspect chỉ truyền khi model cần mặt (model từ đơn); `prev` = lần nhắc trước, để giữ ổn định ở ranh giới */
export function computeHint(hands: HandResult[], face?: FaceRef | null, aspect = 1, prev: Hint = "none"): Hint {
  // Trước hết: khung có đủ chỗ cho động tác không. Ngồi sát thì "đưa tay vào khung" cũng vô ích.
  if (face && needsStepBack(face, aspect, prev === "torso" || prev === "tilt"))
    return (face.cy - face.w) / aspect > HEADROOM - (prev === "tilt" ? HEADROOM_SLACK : 0) ? "tilt" : "torso";
  if (!hands.length) return "none";
  let size = 0;
  let edge = false;
  for (const h of hands) {
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (const p of h.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    if (minX < 0.03 || maxX > 0.97 || minY < 0.03 || maxY > 0.97) edge = true;
    size = Math.max(size, maxY - minY, maxX - minX);
  }
  if (edge) return "edge";
  if (size > 0.6) return "close";
  if (size < 0.12) return "far";
  return "ok";
}
