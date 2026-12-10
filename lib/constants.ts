// Hằng số dùng chung — PHẢI khớp y hệt training/config.py
export const NUM_HANDS = 2;
export const NUM_LANDMARKS = 21;
export const COORDS = 3;
export const FEATURES_PER_HAND = NUM_LANDMARKS * COORDS; // 63
export const FEATURES_PER_FRAME = NUM_HANDS * FEATURES_PER_HAND; // 126

export const SEQ_LEN = 30;

/** Đặc trưng mỗi frame mà model cần (phải khớp training/eval/try_models.py):
 *  "hands" = 126 số hình dạng hai bàn tay (model câu giao tiếp, model từ cũ)
 *  "face"  = 136 số: thêm vị trí cổ tay và đầu ngón giữa so với MẶT, cộng vector giữa hai cổ tay */
export type FeatureKind = "hands" | "face";
export const FACE_LOC = 4;
export const FEATURES_PER_FRAME_FACE = FEATURES_PER_FRAME + 2 * FACE_LOC + 2; // 136
export const MIDDLE_TIP = 12;

export const WRIST = 0;
export const MIDDLE_MCP = 9;

// Ngưỡng tin cậy để coi là "đúng" (model từ đơn). Chọn bằng training/eval/try_models.py --calibrate
// trên người ký lạ (12/10/2026, face+cnn): 0,4 → 89% lần ký đúng được báo Đúng, 40% lần ký sai lọt (= 8% tổng);
// 0,6 → 75% / 18%. Model này train với label smoothing nên độ tin cậy thấp hơn model cũ.
export const CONFIDENCE_THRESHOLD = 0.4;
// Ngưỡng RIÊNG cho những từ model chọn đúng nhưng điểm vốn thấp: ký y hệt video mẫu vẫn chỉ được
// 20–39%, nên với ngưỡng chung thì gần như không bao giờ được báo Đúng.
// Căn lại 08/12/2026 theo điểm GỘP hai model (MODEL_PARTNERS), trên 478 lần ký từ video mẫu phát vào camera giả:
// báo Đúng 417 lần (87,2%) so với 395 (82,6%) khi giữ bộ ngưỡng cũ, không có thêm lần sai nào lọt.
// Chỉ là giải pháp tạm, căn trên MỘT video mỗi từ. Train lại model (hoặc có tập kiểm tra) thì đo lại / bỏ.
// Không thêm từ mà động tác của từ khác hay bị nhận nhầm thành nó (vd "Uống": model cũ chấm video "Ăn" ra
// "Uống 36%"). Kiểm bằng tests/e2e/thresholds.unit.ts.
export const WORD_THRESHOLDS: Record<string, number> = {
  "Xe đạp": 0.35,
  "Ban đêm": 0.3,
  "Cách ly": 0.3,
  "Ngón tay": 0.3,
  "Thăm": 0.3,
  "An ủi": 0.25,
  "Bệnh nhân": 0.25,
  "Học sinh": 0.25,
  "Phục hồi": 0.25,
  "Xe máy": 0.25,
  "Thương": 0.22,
  "Chấp nhận": 0.2,
};
/** Độ tin cậy tối thiểu để coi lần ký từ `word` là đúng (model từ đơn) */
export const wordThreshold = (word: string): number => WORD_THRESHOLDS[word] ?? CONFIDENCE_THRESHOLD;
// "Đứng đầu rõ ràng" (lib/verdict.ts): chưa tới ngưỡng trên nhưng từ đang tập đứng đầu, điểm ≥ CLEAR_LEAD_MIN và
// gấp ≥ CLEAR_LEAD_RATIO lần từ đứng thứ hai thì vẫn tính Đúng.
// Lý do (10/12/2026): người dùng ký "Chào" được "Chào 35%" và bị báo Chưa đúng; chính video mẫu "Chào" cũng chỉ
// 30–54%, trong khi từ thứ hai 7–14%. Đo trên 180 lần ký của 96 từ (video mẫu phát vào camera giả, khung thấy cả
// người; scripts/capture-segments.cjs + scripts/calibrate-verdict.cjs): báo Đúng 144 → 150, ký từ khác mà lọt 7 → 8
// (thêm "Xe máy" bị nhận thành "Đi 38%"). Tỉ lệ 1,5 cứu thêm 6 lần nhưng lọt thêm 1, nên giữ 2.
// Khung NGỒI SÁT (chỉ thấy từ ngực trở lên, 108 lần ký của 58 từ; 43 từ không ghi được lần nào vì động tác nằm
// ngoài khung): model chỉ chọn đúng từ 58 lần, báo Đúng 48 → 50, lọt 22 → 27. Ở khung này luật mới gần như không
// giúp; thứ cần sửa là nhắc người dùng lùi ra (computeHint chỉ xét cỡ bàn tay, ngồi sát vẫn báo "Tốt rồi").
// Chưa đo được: người ký SAI động tác của chính từ đang tập. 30 lần còn trượt phần lớn là model chọn nhầm từ.
export const CLEAR_LEAD_MIN = 0.25;
export const CLEAR_LEAD_RATIO = 2;
// Model câu giao tiếp vẫn là model cũ (không smoothing) → giữ ngưỡng cũ
export const PHRASE_CONFIDENCE_THRESHOLD = 0.6;

// Đường dẫn model & nhãn (đặt trong public/)
import { asset } from "./base";

export const MODEL_URL = asset("/models/vsl/model.json");
// Model đi kèm: chạy cùng model chính rồi lấy TRUNG BÌNH điểm (lib/classifier.ts). vsl-b train lại cùng
// kiến trúc, cùng dữ liệu bằng training/colab_train_vsl_face.ipynb (08/12/2026). Đo trên 478 lần ký từ video
// mẫu: gộp đúng từ 92,1% (model chính 89,7%, vsl-b 87,9%), không từ nào kém đi rõ. Video mẫu nằm trong dữ liệu
// train nên đây chỉ là kiểm tra không hỏng, chưa phải độ chính xác với người lạ.
export const MODEL_PARTNERS: Record<string, string[]> = { [MODEL_URL]: [asset("/models/vsl-b/model.json")] };
export const LABELS_URL = asset("/labels.json");
/** Đặc trưng của model từ đơn hiện tại (đổi sang "face" khi thay model) */
export const WORD_FEATURES: FeatureKind = "face";
