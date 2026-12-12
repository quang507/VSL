"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Gauge, WifiOff } from "lucide-react";
import { TopBar } from "@/components/ui";
import SelfCompare from "@/components/SelfCompare";
import CameraIntro, { useCameraIntro } from "@/components/CameraIntro";
import { useProfile } from "@/lib/profile";
import { VARIANT_NAME, preferredVariant, useQipedc, variantsOf, videoUrl, wordUrl } from "@/lib/qipedc";

/**
 * Tự so với mẫu cho từ trong từ điển Bộ GD&ĐT: quay 3 giây rồi xem cạnh video mẫu (components/SelfCompare,
 * dùng chung với màn bài học).
 * KHÔNG chấm điểm: đã đo, so lần ký với video từ điển chỉ nhận đúng ~55% và khen nhầm ~18%
 * (training/qipedc/report_cross.json), chưa đủ tin cậy để báo đúng/sai.
 */
function Inner() {
  const params = useSearchParams();
  const w = (params.get("w") ?? "").normalize("NFC").trim();
  const si = Math.max(0, Math.floor(Number(params.get("s")) || 0));
  const { entries, loading } = useQipedc();
  const { profile } = useProfile();
  const entry = useMemo(() => entries.find((e) => e.w === w), [entries, w]);
  const sense = entry?.s[Math.min(si, entry.s.length - 1)];
  const [variant, setVariant] = useState("");
  const [slow, setSlow] = useState(true);
  // Video lấy từ server Bộ GD&ĐT: mạng rớt / server lỗi thì báo rõ thay vì ô đen
  const [failedId, setFailedId] = useState<string | null>(null);
  const demo = useRef<HTMLVideoElement>(null);
  const [introSeen, startCamera] = useCameraIntro();

  useEffect(() => {
    if (sense) setVariant(preferredVariant(sense, profile.region));
  }, [sense, profile.region]);
  useEffect(() => {
    if (demo.current) demo.current.playbackRate = slow ? 0.5 : 1;
  }, [slow, variant]);

  const id = sense?.v[variant as keyof typeof sense.v];
  const variants = sense ? variantsOf(sense) : [];

  if (!loading && entries.length > 0 && !entry)
    return (
      <main className="app">
        <TopBar back="/tu-dien" title="Từ điển" />
        <div className="card">{w ? `Không tìm thấy “${w}”.` : "Chưa chọn từ."}</div>
      </main>
    );

  return (
    <main className="app" style={{ gap: 16 }}>
      <TopBar back={w ? wordUrl(w, si) : "/tu-dien"} title="Tự so với mẫu" />
      <h1 className="d4">{w}</h1>
      {variants.length > 1 && (
        <div className="seg" role="group" aria-label="Biến thể theo miền">
          {variants.map((r) => (
            <button key={r} type="button" aria-pressed={r === variant} onClick={() => setVariant(r)}>
              {VARIANT_NAME[r]}
            </button>
          ))}
        </div>
      )}
      {(() => {
        const sample = (
          <div className="vid" style={{ aspectRatio: "16 / 9", background: "#111" }}>
            {id && failedId === id && (
              <div className="col" role="alert" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", gap: 8, color: "#fff", textAlign: "center", padding: 16 }}>
                <WifiOff size={28} aria-hidden />
                <span className="bb">Không tải được video. Cần có mạng để xem từ điển Bộ GD&ĐT.</span>
                <button type="button" className="btn btn--tertiary btn--md" onClick={() => setFailedId(null)} style={{ minHeight: 44 }}>
                  Thử lại
                </button>
              </div>
            )}
            {id && failedId !== id && (
              <video
                key={id}
                ref={demo}
                src={videoUrl(id)}
                onError={() => setFailedId(id)}
                autoPlay
                loop
                muted
                playsInline
                style={{ transform: profile.leftHanded ? "scaleX(-1)" : undefined, transition: "transform 0.2s ease" }}
                onLoadedData={() => {
                  if (demo.current) demo.current.playbackRate = slow ? 0.5 : 1;
                }}
                aria-label={`Video mẫu “${w}”`}
              />
            )}
            <button
              type="button"
              className="pill"
              onClick={() => setSlow(!slow)}
              style={{ position: "absolute", top: 8, left: 8, background: "rgba(0,0,0,.6)", color: "#fff", border: "none", minHeight: 44 }}
              aria-label="Đổi tốc độ video mẫu"
            >
              <Gauge size={16} aria-hidden /> {slow ? "Chậm 0.5x" : "Tốc độ 1x"}
            </button>
          </div>
        );
        return introSeen ? (
          <SelfCompare sample={sample} />
        ) : (
          <>
            {sample}
            <CameraIntro onStart={startCamera} />
          </>
        );
      })()}
      <p className="sm" style={{ margin: 0 }}>
        App chỉ chấm 100 từ trong Lộ trình.
      </p>
    </main>
  );
}

export default function TemplatePracticePage() {
  return (
    <Suspense fallback={<main className="app">Đang tải…</main>}>
      <Inner />
    </Suspense>
  );
}
