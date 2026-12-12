"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, CheckCircle2, Columns2, RotateCcw, Video } from "lucide-react";
import CameraStage from "@/components/CameraStage";
import CameraError from "@/components/CameraError";
import { Btn, IconCircle } from "@/components/ui";
import { useSignPractice } from "@/lib/useSignPractice";
import { LABELS_URL, MODEL_URL, WORD_FEATURES } from "@/lib/constants";

// Dùng chung cho 100 từ có chấm (màn bài học) và 3.315 từ từ điển Bộ GD&ĐT (docs/NGHIEN_CUU_UX.md F6).
/** Tự so với mẫu: quay mình 3 giây rồi xem cạnh video mẫu. App không chấm ở đây; người học tự quyết là đã giống chưa. */
export default function SelfCompare({ sample, onGoPractice, onSelfPass }: {
  /** Video mẫu (khung 16:9) */
  sample: ReactNode;
  /** Có thì hiện nút "Làm để app chấm" (chỉ 100 từ có model chấm) */
  onGoPractice?: () => void;
  /** Có thì sau khi quay hiện nút tự ghi nhận là đúng (tính vào tiến độ) */
  onSelfPass?: () => void;
}) {
  const { videoRef, canvasRef, phase, handsVisible, hint, cameraError, stalled, resumeCamera } = useSignPractice(MODEL_URL, LABELS_URL, WORD_FEATURES);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanupRecordedUrl = () => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedUrl(null);
  };

  useEffect(() => {
    return () => {
      if (recordTimeoutRef.current) clearTimeout(recordTimeoutRef.current);
      const mr = mediaRecorderRef.current;
      if (mr) {
        // Tháo handler TRƯỚC khi stop: onstop chạy bất đồng bộ sau khi đã unmount,
        // sẽ tạo Blob URL không ai revoke và setState trên component đã chết.
        mr.ondataavailable = null;
        mr.onstop = null;
        if (mr.state !== "inactive") mr.stop();
        mediaRecorderRef.current = null;
      }
      chunksRef.current = [];
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
        recordedUrlRef.current = null;
      }
    };
  }, []);

  const startSelfRecord = () => {
    if (!videoRef.current || !videoRef.current.srcObject) return;
    const stream = videoRef.current.srcObject as MediaStream;
    try {
      chunksRef.current = [];
      let mimeType = "";
      if (typeof MediaRecorder !== "undefined") {
        if (typeof MediaRecorder.isTypeSupported === "function") {
          if (MediaRecorder.isTypeSupported("video/webm")) mimeType = "video/webm";
          else if (MediaRecorder.isTypeSupported("video/mp4")) mimeType = "video/mp4";
        }
      }
      const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        cleanupRecordedUrl();
        const type = mr.mimeType || mimeType || "video/webm";
        const blob = new Blob(chunksRef.current, { type });
        const newUrl = URL.createObjectURL(blob);
        recordedUrlRef.current = newUrl;
        setRecordedUrl(newUrl);
        setRecording(false);
      };
      mr.start();
      setRecording(true);
      if (recordTimeoutRef.current) clearTimeout(recordTimeoutRef.current);
      recordTimeoutRef.current = setTimeout(() => {
        if (mr.state === "recording") mr.stop();
      }, 3000);
    } catch {
      setRecording(false);
    }
  };

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="tile t-blu" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconCircle icon={Columns2} bg="var(--surface)" fg="var(--acc)" />
        <span className="bm" style={{ color: "var(--txt)" }}>
          Quay 3 giây rồi so với mẫu. Không chấm điểm, clip không được lưu.
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, alignItems: "start" }}>
        <div className="col col--tight">
          <span className="eyebrow">Video mẫu</span>
          {sample}
        </div>
        <div className="col col--tight">
          <span className="eyebrow">{recordedUrl ? "Clip của bạn" : "Camera của bạn"}</span>
          {recordedUrl ? (
            <div style={{ aspectRatio: "16 / 9", background: "#111", borderRadius: 20, overflow: "hidden", position: "relative" }}>
              <video
                src={recordedUrl}
                autoPlay
                loop
                muted
                playsInline
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              <button
                type="button"
                className="btn btn--secondary"
                style={{
                  position: "absolute",
                  bottom: 10,
                  right: 10,
                  minHeight: 44,
                  minWidth: 44,
                  padding: "0 14px",
                  background: "rgba(0,0,0,0.7)",
                  color: "#fff",
                  borderColor: "transparent",
                  fontWeight: 600,
                  fontSize: 13,
                }}
                onClick={cleanupRecordedUrl}
              >
                <RotateCcw size={16} aria-hidden /> Quay lại
              </button>
            </div>
          ) : (
            <CameraStage
              videoRef={videoRef}
              canvasRef={canvasRef}
              phase={phase === "loading" ? "loading" : "ready"}
              count={0}
              handsVisible={handsVisible}
              hint={hint}
              error={!!cameraError}
              stalled={stalled}
              onResume={resumeCamera}
            />
          )}
        </div>
      </div>

      {cameraError && <CameraError problem={cameraError} note="Bạn vẫn xem được video mẫu." />}

      <div className="row" style={{ gap: 10 }}>
        {!recordedUrl && !cameraError && (
          <button
            type="button"
            className="btn btn--secondary btn--lg"
            style={{ flex: 1, minHeight: 48, fontWeight: 700, borderColor: recording ? "var(--red)" : undefined, color: recording ? "var(--red-txt)" : undefined }}
            onClick={startSelfRecord}
            disabled={recording || phase === "loading"}
          >
            <Video size={20} aria-hidden /> {recording ? "Đang quay 3 giây…" : "Quay 3 giây để đối chiếu"}
          </button>
        )}
        {recordedUrl && onSelfPass && (
          <Btn level="positive" icon={CheckCircle2} onClick={onSelfPass} style={{ flex: 1 }}>
            Giống mẫu rồi, tính là đúng
          </Btn>
        )}
        {!recordedUrl && !cameraError && onGoPractice && (
          <Btn icon={Camera} onClick={onGoPractice} style={{ flex: 1 }}>
            Làm để app chấm
          </Btn>
        )}
      </div>
    </div>
  );
}

