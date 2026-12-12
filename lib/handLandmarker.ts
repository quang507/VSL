// Khởi tạo MediaPipe HandLandmarker (chạy bằng WebAssembly trong browser).
// WASM và model nằm sẵn trong app (public/mediapipe, xem scripts/copy-mediapipe.mjs):
// không cần mạng, và luôn đúng phiên bản với thư viện JS.
import {
  HandLandmarker,
  FaceDetector,
  FilesetResolver,
} from "@mediapipe/tasks-vision";
import type { FaceRef } from "./faceTracker";
import { NUM_HANDS } from "./constants";
import { faceCrop, faceCropSettled, FACE_CROP, type Crop } from "./faceCrop";
import { asset } from "./base";
import type { Pt, HandResult } from "./landmarks";
import { DetectorLoadError } from "./camera";

let landmarker: HandLandmarker | null = null;
let faceDetector: FaceDetector | null = null;
let visionP: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null;
// Tải WASM lỗi (mạng rớt) thì bỏ promise đã hỏng để lần sau thử lại, không phải tải lại trang
const getVision = () =>
  (visionP ??= FilesetResolver.forVisionTasks(asset("/mediapipe/wasm")).catch((e) => {
    visionP = null;
    throw e;
  }));

/** Bộ dò mặt (BlazeFace tầm gần, 230 KB): chỉ cần khung mặt làm mốc cho vị trí tay.
 *  Chạy chế độ IMAGE vì mỗi frame có thể phải dò vài lần (cả khung rồi ô quanh mặt, xem detectFace);
 *  bộ dò này không theo vết giữa các frame nên chế độ VIDEO cũng không cho thêm gì. */
export async function getFaceDetector(): Promise<FaceDetector> {
  if (faceDetector) return faceDetector;
  const vision = await getVision();
  const make = (delegate: "GPU" | "CPU") =>
    FaceDetector.createFromOptions(vision, {
      baseOptions: { modelAssetPath: asset("/mediapipe/blaze_face_short_range.tflite"), delegate },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.5,
    });
  try {
    faceDetector = await make("GPU");
  } catch {
    faceDetector = await make("CPU");
  }
  return faceDetector;
}

export interface FaceSeen {
  /** Mặt to nhất trong frame, toạ độ như FaceRef (y đã nhân aspect) */
  face: FaceRef;
  /** Khung lúc này không đáng tin làm mốc: có điểm bàn tay nằm trong khung mặt (nới 15%),
   *  hoặc mới chỉ tìm thô được mặt trên cả khung, chưa đo lại được trong ô quanh mặt */
  covered: boolean;
}

/** Khung mặt, đơn vị điểm ảnh của khung camera */
type PxBox = { x: number; y: number; w: number; h: number };

let lastHandTimestamp = -1;
let lastFaceTimestamp = -1;
let lastFace: PxBox | null = null; // khung mặt của frame trước: chỗ đặt ô đo cho frame này
let cropCanvas: HTMLCanvasElement | null = null;
let cropCtx: CanvasRenderingContext2D | null = null;

/** Mặt to nhất trên cả khung video, hoặc chỉ trong ô `crop` của nó. */
function findFace(fd: FaceDetector, video: HTMLVideoElement, crop?: Crop): PxBox | null {
  let src: HTMLVideoElement | HTMLCanvasElement = video;
  let k = 1, ox = 0, oy = 0;
  if (crop) {
    if (!cropCanvas) {
      cropCanvas = document.createElement("canvas");
      cropCanvas.width = cropCanvas.height = FACE_CROP.INPUT_PX;
      cropCtx = cropCanvas.getContext("2d");
    }
    if (!cropCtx) return null;
    cropCtx.drawImage(video, crop.x, crop.y, crop.s, crop.s, 0, 0, FACE_CROP.INPUT_PX, FACE_CROP.INPUT_PX);
    src = cropCanvas;
    k = crop.s / FACE_CROP.INPUT_PX;
    ox = crop.x;
    oy = crop.y;
  }
  let best: PxBox | null = null, area = 0;
  for (const d of fd.detect(src).detections) {
    const b = d.boundingBox;
    if (!b || b.width * b.height <= area) continue;
    area = b.width * b.height;
    best = { x: ox + b.originX * k, y: oy + b.originY * k, w: b.width * k, h: b.height * k };
  }
  return best;
}

/** Đo lại khung mặt trong ô vuông quanh `start`, thu ô dần tới khi số đo tin được (xem faceCrop.ts).
 *  null = không thấy mặt trong ô (mặt đã rời chỗ cũ, hoặc đang bị tay che). */
function measureFace(fd: FaceDetector, video: HTMLVideoElement, start: PxBox): { box: PxBox; settled: boolean } | null {
  let cur = start;
  for (let i = 0; i < 4; i++) {
    const crop = faceCrop(video.videoWidth, video.videoHeight, { cx: cur.x + cur.w / 2, cy: cur.y + cur.h / 2, width: cur.w });
    const b = findFace(fd, video, crop);
    if (!b) return null;
    cur = b;
    if (faceCropSettled(crop, b.w)) return { box: b, settled: true };
  }
  return { box: cur, settled: false };
}

/** null nếu không thấy mặt. */
export function detectFace(fd: FaceDetector, video: HTMLVideoElement, timestampMs: number, hands: HandResult[] = []): FaceSeen | null {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  if (timestampMs < lastFaceTimestamp - 1000) lastFaceTimestamp = -1;
  if (timestampMs <= lastFaceTimestamp) return null;
  lastFaceTimestamp = timestampMs;
  try {
    // Bình thường: 1 lần dò, trong ô quanh chỗ mặt ở frame trước.
    let m = lastFace ? measureFace(fd, video, lastFace) : null;
    if (!m) {
      // Chưa biết mặt ở đâu, hoặc mặt không còn trong ô cũ: tìm thô trên cả khung. Vị trí tìm thô
      // thì đúng nhưng bề ngang có thể bị báo to, nên chỉ dùng để đặt ô đo, không dùng làm mốc.
      const far = findFace(fd, video);
      if (!far) {
        lastFace = null;
        return null;
      }
      m = (lastFace ? null : measureFace(fd, video, far)) ?? { box: far, settled: false };
    }
    lastFace = m.box;
    const box = { x0: m.box.x / w, y0: m.box.y / h, x1: (m.box.x + m.box.w) / w, y1: (m.box.y + m.box.h) / h };
    const mx = (box.x1 - box.x0) * 0.15, my = (box.y1 - box.y0) * 0.15;
    const covered = !m.settled || hands.some((hd) => hd.points.some((p) => p.x > box.x0 - mx && p.x < box.x1 + mx && p.y > box.y0 - my && p.y < box.y1 + my));
    return { face: { cx: (box.x0 + box.x1) / 2, cy: ((box.y0 + box.y1) / 2) * (h / w), w: box.x1 - box.x0 }, covered };
  } catch (err) {
    console.warn("FaceDetector error:", err);
    return null;
  }
}

export async function getHandLandmarker(): Promise<HandLandmarker> {
  if (landmarker) return landmarker;
  const vision = await getVision();
  const make = (delegate: "GPU" | "CPU") =>
    HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: asset("/mediapipe/hand_landmarker.task"),
        delegate,
      },
      runningMode: "VIDEO",
      numHands: NUM_HANDS,
    });
  // Một số máy (nhất là iPhone/Safari cũ) không tạo được GPU delegate → lùi về CPU
  try {
    landmarker = await make("GPU");
  } catch {
    landmarker = await make("CPU");
  }
  return landmarker;
}

// Chạy detect trên 1 frame video -> danh sách tay đã gắn nhãn Left/Right
let warmed = false;
/** Lần dò đầu tiên đứng máy vài giây (biên dịch shader). Chạy trước một khung trống lúc màn hình còn ghi
 *  "đang tải", để khi app bảo "Làm theo mẫu" là dùng được ngay. */
function warmUp(hl: HandLandmarker, fd: FaceDetector | null) {
  if (warmed) return;
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 360;
  if (!c.getContext("2d")) return;
  try {
    const t = Math.max(performance.now(), lastHandTimestamp + 1);
    hl.detectForVideo(c, t);
    lastHandTimestamp = t;
    fd?.detect(c);
    warmed = !!fd;
  } catch {
    /* không làm nóng được thì lần dò thật sẽ tự làm */
  }
}

/** Bộ dò tay, kèm bộ dò mặt khi model cần. Lỗi tải (mất mạng lần đầu dùng) ném DetectorLoadError. */
export async function loadDetectors(face: true): Promise<[HandLandmarker, FaceDetector]>;
export async function loadDetectors(face: boolean): Promise<[HandLandmarker, FaceDetector | null]>;
export async function loadDetectors(face: boolean): Promise<[HandLandmarker, FaceDetector | null]> {
  try {
    const hl = await getHandLandmarker();
    const fd = face ? await getFaceDetector() : null;
    warmUp(hl, fd);
    return [hl, fd];
  } catch (e) {
    throw new DetectorLoadError(String(e));
  }
}

export function detectHands(
  hl: HandLandmarker,
  video: HTMLVideoElement,
  timestampMs: number
): HandResult[] {
  if (timestampMs < lastHandTimestamp - 1000) lastHandTimestamp = -1;
  if (timestampMs <= lastHandTimestamp) return [];
  lastHandTimestamp = timestampMs;
  try {
    const res = hl.detectForVideo(video, timestampMs);
    const out: HandResult[] = [];
    if (res.landmarks && res.handedness) {
      for (let i = 0; i < res.landmarks.length; i++) {
        const cat = res.handedness[i][0];
        const handed = cat?.categoryName as "Left" | "Right";
        const points: Pt[] = res.landmarks[i].map((p) => ({
          x: p.x,
          y: p.y,
          z: p.z,
        }));
        out.push({ label: handed, score: cat?.score ?? 0, points });
      }
    }
    return out;
  } catch (err) {
    console.warn("HandLandmarker error:", err);
    return [];
  }
}
