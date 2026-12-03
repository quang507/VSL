// Ô vuông quanh mặt để đưa cho bộ dò mặt (BlazeFace tầm gần), thay vì đưa cả khung camera.
//
// Vì sao: bề ngang mặt là "thước đo" cho vị trí bàn tay (xem buildFrameFeatures). BlazeFace thu ảnh
// về 128×128 (đệm cho vuông theo cạnh DÀI) và không báo được khung mặt nhỏ hơn ~14% cạnh đó:
// mặt nhỏ hơn thì nó vẫn báo ~14%, tức TO HƠN THẬT. Video train là hình vuông, người ký đứng vừa
// khung nên mặt chiếm 15–18% → đo đúng. Webcam 16:9 / 4:3 / điện thoại dọc, hoặc người đứng xa,
// thì mặt chỉ còn 8–10% → thước to gấp 1,4–1,9 lần → mọi vị trí tay co về phía mặt → model nhận sai
// (đo 02/12/2026: video mẫu "Chào" ở khung 960×540 ra "Uống 16%", khung vuông ra "Chào 53%").
// Cách sửa: đo trong một ô vuông mà mặt chiếm ~1/K cạnh. Kết quả không còn phụ thuộc hình dạng
// khung camera hay người đứng gần/xa.
export const FACE_CROP = {
  K: 5, // cạnh ô = K × bề ngang mặt → mặt chiếm 20% cạnh, trên mức sàn 14% một khoảng an toàn
  MIN_RATIO: 0.17, // mặt chiếm ít hơn chừng này cạnh ô thì số đo còn bị sàn kéo to → thu ô rồi đo lại
  MIN_PX: 64, // ô nhỏ hơn nữa thì quá ít điểm ảnh để dò
  INPUT_PX: 256, // kích thước ảnh vẽ ô ra để đưa cho bộ dò (bộ dò tự thu về 128)
};

export interface FaceBox {
  /** Tâm và bề ngang khung mặt, đơn vị điểm ảnh của khung camera */
  cx: number;
  cy: number;
  width: number;
}

export interface Crop {
  /** Góc trên trái và cạnh của ô vuông, đơn vị điểm ảnh của khung camera */
  x: number;
  y: number;
  s: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Ô vuông đặt giữa mặt, cạnh = K × bề ngang mặt, luôn nằm trọn trong khung w×h. */
export function faceCrop(w: number, h: number, face: FaceBox): Crop {
  const s = Math.round(Math.min(w, h, Math.max(FACE_CROP.MIN_PX, FACE_CROP.K * face.width)));
  return { x: clamp(Math.round(face.cx - s / 2), 0, w - s), y: clamp(Math.round(face.cy - s / 2), 0, h - s), s };
}

/** Số đo trong ô này đã tin được chưa (mặt đủ to so với ô, hoặc ô không thu nhỏ thêm được nữa). */
export function faceCropSettled(crop: Crop, width: number): boolean {
  return width >= FACE_CROP.MIN_RATIO * crop.s || crop.s <= FACE_CROP.MIN_PX;
}
