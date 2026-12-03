"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Info, RotateCcw, Sparkles } from "lucide-react";
import CameraStage from "@/components/CameraStage";
import CameraError from "@/components/CameraError";
import { Btn } from "@/components/ui";
import { useSignPractice } from "@/lib/useSignPractice";
import { useContinuousSign } from "@/lib/useContinuousSign";
import { loadProfile, saveProfile } from "@/lib/profile";
import type { Prediction } from "@/lib/classifier";
import type { FeatureKind } from "@/lib/constants";

interface Props {
  modelUrl: string;
  labelsUrl: string;
  target?: string;
  /** Đặc trưng model cần ("face" = cần thấy cả mặt trong khung) */
  features?: FeatureKind;
  /** Kết quả một lần ký. null = không thấy tay (chỉ ở chế độ bấm nút). */
  onResult: (pred: Prediction | null) => void;
  /** Ngừng chấm (đã đúng, hoặc đang chờ sang câu khác). */
  locked?: boolean;
  /** Đã ký ít nhất một lần → nút ghi "Thử lại" (chế độ bấm nút). */
  attempted?: boolean;
  errorNote?: string;
  manualLabel?: string;
  /** Hiện ở góc khung camera (video mẫu thu nhỏ). */
  corner?: React.ReactNode;
}

/**
 * Khung camera + chấm ký hiệu, hai chế độ theo Cài đặt → "Tự chấm khi ký":
 *  - Tự chấm (mặc định): không cần bấm gì. App thấy tay chuyển động thì ghi, tay dừng ~0,5 giây
 *    hoặc hạ xuống thì chấm, rồi tự chờ lần ký tiếp theo.
 *  - Bấm nút: đếm ngược 3-2-1 rồi ghi 2,5 giây (cho người muốn có thời gian vào vị trí).
 * Mỗi chế độ là một component riêng để chỉ mở MỘT luồng camera.
 */
export default function SignCapture(props: Props) {
  const [auto, setAuto] = useState<boolean | null>(null);
  useEffect(() => setAuto(loadProfile().autoSign), []);
  if (auto === null) return <div className="cam skeleton" aria-hidden />;
  const toggleMode = (newAuto: boolean) => {
    setAuto(newAuto);
    saveProfile({ autoSign: newAuto });
  };
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row row--between" style={{ alignItems: "center" }}>
        <span className="eyebrow" style={{ color: "var(--txt2)" }}>Chế độ camera</span>
        <div className="row" style={{ gap: 4, background: "var(--neu)", padding: 3, borderRadius: 12 }}>
          <button
            type="button"
            className="btn btn--sm"
            style={{
              minHeight: 32,
              padding: "0 10px",
              fontSize: 12,
              fontWeight: 700,
              borderRadius: 8,
              border: "none",
              background: auto ? "var(--surface)" : "transparent",
              color: auto ? "var(--acc)" : "var(--txt2)",
              boxShadow: auto ? "0 2px 6px rgba(0,0,0,0.08)" : "none",
            }}
            onClick={() => toggleMode(true)}
          >
            ⚡ Tự động chấm
          </button>
          <button
            type="button"
            className="btn btn--sm"
            style={{
              minHeight: 32,
              padding: "0 10px",
              fontSize: 12,
              fontWeight: 700,
              borderRadius: 8,
              border: "none",
              background: !auto ? "var(--surface)" : "transparent",
              color: !auto ? "var(--acc)" : "var(--txt2)",
              boxShadow: !auto ? "0 2px 6px rgba(0,0,0,0.08)" : "none",
            }}
            onClick={() => toggleMode(false)}
          >
            ⏱ Bấm 3-2-1
          </button>
        </div>
      </div>
      {auto ? <AutoCapture {...props} /> : <ManualCapture {...props} />}
    </div>
  );
}

const COOLDOWN_MS = 1500; // nghỉ sau mỗi lần chấm để đọc kết quả và hạ tay
const MIN_CONF = 0.22; // dưới mức này coi là cử động vu vơ, không tính là một lần ký (mô hình 100 nhãn phân tán xác suất)

function AutoCapture({ modelUrl, labelsUrl, features = "hands", onResult, locked, errorNote, corner, target }: Props) {
  const cb = useRef(onResult);
  cb.current = onResult;
  const lockedRef = useRef(!!locked);
  lockedRef.current = !!locked;
  const targetRef = useRef(target);
  targetRef.current = target;
  const [cooling, setCooling] = useState(false);
  const [unclear, setUnclear] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const { videoRef, canvasRef, status, handsVisible, hint, faceSeen, modelReady, modelFailed, cameraError, stalled, resumeCamera, setPaused } = useContinuousSign(modelUrl, labelsUrl, (top) => {
    if (lockedRef.current) return;
    if (!top || top.length === 0) {
      setUnclear(true);
      return;
    }
    const curTarget = targetRef.current?.trim().toLowerCase();
    let best = top[0];
    let matched = false;
    if (curTarget) {
      const targetCandidate = top.find((c) => c.label.trim().toLowerCase() === curTarget);
      if (targetCandidate && (targetCandidate === best || (targetCandidate.confidence >= 0.20 && best.confidence - targetCandidate.confidence <= 0.15))) {
        best = targetCandidate;
        matched = true;
      }
    }
    if (!best || best.confidence < MIN_CONF) {
      setUnclear(true);
      return;
    }
    if (curTarget && !matched) {
      setUnclear(true);
      setCooling(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCooling(false), 800);
      return;
    }
    setUnclear(false);
    cb.current(best);
    setCooling(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCooling(false), COOLDOWN_MS);
  }, features);

  useEffect(() => setPaused(!!locked || cooling), [locked, cooling, setPaused]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const phase = status === "loading" ? "loading" : status === "watching" && !locked ? "recording" : "ready";
  const msg = cameraError
    ? ""
    : status === "loading"
      ? "Đang mở camera…"
      : modelFailed
        ? "Chưa tải được bộ chấm nên chưa chấm điểm. Khung xương tay vẫn hoạt động."
        : !modelReady
        ? "Đang tải bộ chấm…"
        : locked
          ? ""
          : status === "thinking"
            ? "Đang chấm…"
            : status === "watching"
              ? "Đang xem bạn ký. Ký xong thì giữ yên tay hoặc hạ tay xuống."
              : unclear
                ? (targetRef.current ? `Chưa nhận ra ký hiệu “${targetRef.current}”. Cứ vẫy tay theo video mẫu nhé.` : "Chưa nhìn rõ động tác. Ký lại chậm hơn một chút nhé.")
                : "Cứ ký theo mẫu, app tự chấm. Không cần bấm nút.";

  return (
    <>
      <CameraStage videoRef={videoRef} canvasRef={canvasRef} phase={phase} count={0} handsVisible={handsVisible} hint={features === "face" && !faceSeen && status !== "loading" ? "noface" : hint} error={!!cameraError} stalled={stalled} onResume={resumeCamera} corner={corner} />
      {cameraError && <CameraError note={errorNote} />}
      {msg && (
        <p className="row" role="status" aria-live="polite" style={{ margin: 0, gap: 8, justifyContent: "center", textAlign: "center", fontWeight: 700, color: "var(--ink)" }}>
          <Sparkles size={18} aria-hidden style={{ flex: "none" }} />
          {msg}
        </p>
      )}
    </>
  );
}

function ManualCapture({ modelUrl, labelsUrl, features = "hands", onResult, locked, attempted, errorNote, manualLabel, corner, target }: Props) {
  const { videoRef, canvasRef, phase, count, handsVisible, hint, faceSeen, modelReady, cameraError, stalled, resumeCamera, waveTick, start } = useSignPractice(modelUrl, labelsUrl, features, target);
  const [noHands, setNoHands] = useState(false);
  const busy = phase === "loading" || phase === "countdown" || phase === "recording";

  const go = async () => {
    setNoHands(false);
    const r = await start(target);
    if (!r) setNoHands(true);
    onResult(r);
  };

  // Kích hoạt rảnh tay: VẪY bàn tay xoè qua lại trước camera thì tự bắt đầu đếm ngược.
  // Mỗi cái vẫy chỉ được xử lý một lần; vẫy lúc đang đếm/ghi thì bỏ qua (không để dành cho sau).
  // Dùng được cả sau khi đã chấm (= bấm "Thử lại"), giống nút bấm.
  const handledWave = useRef(0);
  useEffect(() => {
    if (waveTick === handledWave.current) return;
    handledWave.current = waveTick;
    if (!busy && !locked && !cameraError) void go();
  }, [waveTick]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <CameraStage videoRef={videoRef} canvasRef={canvasRef} phase={phase} count={count} handsVisible={handsVisible} hint={features === "face" && !faceSeen && phase !== "loading" ? "noface" : hint} error={!!cameraError} stalled={stalled} onResume={resumeCamera} corner={corner} />
      {cameraError && <CameraError note={errorNote} />}
      {!modelReady && !cameraError && phase !== "loading" && (
        <div className="tile t-yel" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Info size={22} color="var(--yel-txt)" aria-hidden />
          <span className="bm" style={{ color: "var(--txt)" }}>
            Chưa tải được bộ chấm nên chưa chấm điểm. Khung xương tay vẫn hoạt động.
          </span>
        </div>
      )}
      {noHands && modelReady && !busy && (
        <section className="tile t-org" role="status" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Info size={22} color="var(--org-txt)" aria-hidden />
          <span className="bm" style={{ color: "var(--txt)" }}>
            Không thấy tay trong lúc ghi. Đưa tay vào khung rồi thử lại.
          </span>
        </section>
      )}
      {!locked && (
        <Btn icon={attempted ? RotateCcw : Camera} onClick={go} disabled={busy || !!cameraError}>
          {cameraError ? "Chưa mở được camera" : phase === "loading" ? "Đang mở camera…" : phase === "countdown" ? `Chuẩn bị… ${count}` : phase === "recording" ? "Đang ghi…" : attempted ? "Thử lại" : manualLabel ?? "Bắt đầu ký"}
        </Btn>
      )}
    </>
  );
}
