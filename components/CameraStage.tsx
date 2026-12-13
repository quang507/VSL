"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject, type ReactNode } from "react";
import { Hand, ScanFace, CameraOff, MoveDown, MoveHorizontal, ZoomOut, ZoomIn, RotateCcw } from "lucide-react";
import type { Phase } from "@/lib/useSignPractice";
import type { Hint } from "@/lib/hint";
import { Pill } from "./ui";

/** Khung camera dùng chung cho Luyện tập và Đố vui: video gương + khung xương tay + đếm ngược. */
export default function CameraStage({
  videoRef,
  canvasRef,
  phase,
  count,
  handsVisible,
  veil,
  corner,
  error,
  hint = "none",
  stalled,
  onResume,
  focus = false,
  twoHands = false,
  heading,
  focusKey,
}: {
  videoRef: RefObject<HTMLVideoElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  phase: Phase;
  count: number;
  handsVisible: number;
  veil?: ReactNode;
  /** Ô nhỏ ở góc dưới phải, ví dụ video mẫu để vừa nhìn vừa ký theo. */
  corner?: ReactNode;
  error?: boolean;
  hint?: Hint;
  /** Camera đứng hình (bị hệ điều hành ngắt, vd. có cuộc gọi đến) */
  stalled?: boolean;
  onResume?: () => void;
  /** Kéo khung lên đầu màn hình khi nó dài quá màn hình (màn chấm điểm) */
  focus?: boolean;
  /** Từ đang tập cần cả hai tay */
  twoHands?: boolean;
  /** Từ đang tập, nằm ngay trên khung camera: màn hình cuộn xuống camera thì tên từ vẫn còn thấy */
  heading?: ReactNode;
  /** Đổi giá trị (sang từ mới, vừa có kết quả) thì canh lại màn hình về khung camera */
  focusKey?: string;
}) {
  // Khung theo đúng tỉ lệ camera: webcam laptop ngang 4:3, điện thoại dọc → không bị cắt mất tay
  const [ratio, setRatio] = useState<[number, number] | undefined>();
  const box = useRef<HTMLDivElement>(null);
  // Người học đứng cách máy ~1 m, không cuộn được: kéo khung camera lên đầu màn hình để dòng trạng thái và kết quả
  // ngay bên dưới cùng lọt vào màn hình (chiều cao khung giới hạn ở .cam trong globals.css)
  useEffect(() => {
    if (!focus || !box.current) return;
    const r = box.current.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight * 0.75) box.current.scrollIntoView({ block: "start" });
  }, [focus, ratio, focusKey]);
  return (
    <div ref={box} className="cam-wrap">
    {heading}
    <div className="cam" style={ratio ? ({ aspectRatio: `${ratio[0]} / ${ratio[1]}`, "--cam-ratio": ratio[0] / ratio[1] } as CSSProperties) : undefined}>
      <video
        ref={videoRef}
        playsInline
        muted
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth && v.videoHeight) setRatio([v.videoWidth, v.videoHeight]);
        }}
      />
      <canvas ref={canvasRef} />
      <div className={`cam-frame cam-frame--${hint}`} aria-hidden />
      <div className="cam-chip" aria-live="polite">
        <HintChip hint={hint} hands={handsVisible} twoHands={twoHands} tall={!!ratio && ratio[1] > ratio[0]} />
      </div>
      {phase === "recording" && (
        <div className="cam-rec">
          <Pill bg="var(--red)" fg="#fff">
            ● Đang ghi
          </Pill>
        </div>
      )}
      {phase === "recording" && <div className="cam-progress" aria-hidden />}
      {error ? (
        <div className="cam-veil">
          <span className="col" style={{ alignItems: "center", gap: 10 }}>
            <CameraOff size={40} aria-hidden />
            Camera chưa được bật
          </span>
        </div>
      ) : phase === "loading" ? (
        <div className="cam-veil">Đang mở camera…</div>
      ) : (
        stalled && (
          <div className="cam-veil" role="alert">
            <span className="col" style={{ alignItems: "center", gap: 12, textAlign: "center" }}>
              <CameraOff size={40} aria-hidden />
              Camera bị gián đoạn
              {onResume && (
                <button type="button" className="btn btn--tertiary btn--md" onClick={onResume} style={{ minHeight: 48 }}>
                  <RotateCcw size={18} aria-hidden /> Mở lại camera
                </button>
              )}
            </span>
          </div>
        )
      )}
      {phase === "countdown" && (
        <div className="cam-count" aria-live="assertive">
          {count}
        </div>
      )}
      {corner && !error && <div className="cam-pip">{corner}</div>}
      {veil && <div className="cam-veil">{veil}</div>}
    </div>
    </div>
  );
}

const HINTS: Record<Hint, { text: string; icon: typeof Hand; bg: string; fg: string }> = {
  none: { text: "Đưa tay vào khung", icon: ScanFace, bg: "rgba(255,255,255,.92)", fg: "var(--txt)" },
  edge: { text: "Tay sắp ra ngoài khung", icon: MoveHorizontal, bg: "var(--yel)", fg: "var(--yel-txt)" },
  close: { text: "Lùi ra sau một chút", icon: ZoomOut, bg: "var(--yel)", fg: "var(--yel-txt)" },
  far: { text: "Tiến lại gần hơn", icon: ZoomIn, bg: "var(--yel)", fg: "var(--yel-txt)" },
  torso: { text: "Lùi ra: cần thấy từ đầu tới bụng", icon: ZoomOut, bg: "var(--yel)", fg: "var(--yel-txt)" },
  tilt: { text: "Gập màn hình xuống một chút", icon: MoveDown, bg: "var(--yel)", fg: "var(--yel-txt)" },
  noface: { text: "Để cả mặt vào khung", icon: ScanFace, bg: "var(--yel)", fg: "var(--yel-txt)" },
  ok: { text: "Tốt rồi", icon: Hand, bg: "var(--grn-soft)", fg: "var(--grn-txt)" },
};

function HintChip({ hint, hands, twoHands, tall }: { hint: Hint; hands: number; twoHands: boolean; tall: boolean }) {
  if (hint === "ok" && twoHands && hands < 2)
    return (
      <Pill bg="var(--yel)" fg="var(--yel-txt)" icon={Hand}>
        Từ này cần cả hai tay
      </Pill>
    );
  const h = HINTS[hint];
  return (
    <Pill bg={h.bg} fg={h.fg} icon={h.icon}>
      {hint === "ok" ? `${h.text} · thấy ${hands} bàn tay` : hint === "tilt" && tall ? "Chúc điện thoại xuống một chút" : h.text}
    </Pill>
  );
}
