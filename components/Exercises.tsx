"use client";

// Ba kiểu bài tập dùng chung cho Đố vui, Chọn video đúng và bài học trộn (app/hoc).
import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import LoopVideo from "@/components/LoopVideo";
import { signal, fireConfetti } from "@/lib/feedback";
import { loadProfile } from "@/lib/profile";
import { loadProgress } from "@/lib/progress";
import { shuffle } from "@/lib/shuffle";

const MATCH_ROW = "clamp(96px, 16dvh, 140px)"; // ghép cặp: đủ cao để thấy cả người lẫn bàn tay trong video

/** Bốn nút chữ: chọn nghĩa của video. `done` = đã chấm, tô đáp án đúng và ô vừa chọn. */
export function WordChoices({ choices, answer, picked, done, onPick }: { choices: string[]; answer: string; picked: string | null; done: boolean; onPick: (w: string) => void }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
      {choices.map((c) => {
        const mine = picked === c;
        const right = done && c === answer;
        const wrong = done && mine && c !== answer;
        return (
          <button
            key={c}
            type="button"
            disabled={done}
            onClick={() => onPick(c)}
            aria-pressed={mine}
            style={{
              background: right ? "var(--grn-soft)" : wrong ? "var(--red-soft)" : "var(--surface)",
              color: right ? "var(--grn-txt)" : wrong ? "var(--red-txt)" : "var(--txt)",
              border: right ? "2px solid var(--grn)" : wrong ? "2px solid var(--red)" : "1.5px solid var(--line)",
              borderRadius: 16,
              padding: "16px 12px",
              fontSize: 16,
              fontWeight: 700,
              minHeight: 56,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: done ? "default" : "pointer",
              boxShadow: "var(--shadow-tile)",
              transition: "all 0.15s ease",
            }}
          >
            {right && <CheckCircle2 size={18} color="var(--grn-txt)" aria-hidden />}
            {wrong && <AlertCircle size={18} color="var(--red-txt)" aria-hidden />}
            {c}
          </button>
        );
      })}
    </div>
  );
}

/** Bốn ô video: chọn ký hiệu. Tên từ chỉ hiện sau khi chọn (hoặc khi `showNames`). */
export function VideoChoices({ choices, answer, picked, showNames = false, onPick, onBroken }: { choices: string[]; answer: string; picked: string | null; showNames?: boolean; onPick: (w: string) => void; onBroken?: () => void }) {
  const show = picked !== null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, maxWidth: "min(560px, max(300px, 49dvh))", width: "100%", margin: "0 auto" }}>
      {choices.map((w, n) => {
        const right = w === answer;
        const border = show && right ? "var(--grn)" : show && w === picked ? "var(--red)" : "var(--line)";
        return (
          <button
            key={w}
            type="button"
            onClick={() => onPick(w)}
            disabled={show}
            aria-label={show || showNames ? w : `Ký hiệu ${n + 1}`}
            className="card"
            style={{ padding: 6, gap: 6, border: `3px solid ${border}`, alignItems: "stretch", opacity: show && !right && w !== picked ? 0.55 : 1 }}
          >
            <LoopVideo word={w} onBroken={onBroken} label={show || showNames ? w : `Video ${n + 1}`} allowScrubber={false} allowSpeedToggle={false} style={{ width: "100%", aspectRatio: "1 / 1", borderRadius: 14, pointerEvents: "none" }} />
            {(show || showNames) && (
              <span className="row bb" style={{ gap: 6, justifyContent: "center", minHeight: 24, color: "var(--txt)" }}>
                {show && right && <CheckCircle2 size={18} color="var(--grn-txt)" aria-hidden />}
                {show && w === picked && !right && <XCircle size={18} color="var(--neg)" aria-hidden />}
                {w}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Ghép chữ với video. Nơi gọi giữ danh sách cặp đã ghép (`done`), để rời màn rồi quay lại không phải ghép lại. */
export function MatchPairs({ words, done, onMatch, onBroken }: { words: string[]; done: string[]; onMatch: (word: string) => void; onBroken?: () => void }) {
  const videos = useMemo(() => shuffle(words), [words]); // cột video phải khác thứ tự cột chữ
  const [text, setText] = useState<string | null>(null);
  const [video, setVideo] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const choose = (side: "text" | "video", w: string) => {
    if (error || done.includes(w)) return;
    const other = side === "text" ? video : text;
    if (!other) {
      (side === "text" ? setText : setVideo)(w);
      return;
    }
    const ok = other === w;
    signal(ok, { sound: loadProgress().soundOn, vibrate: loadProfile().vibrate });
    const clear = () => {
      setText(null);
      setVideo(null);
      setError(false);
    };
    if (ok) {
      fireConfetti();
      clear();
      onMatch(w);
    } else {
      (side === "text" ? setText : setVideo)(w); // tô cả hai ô vừa chọn
      setError(true);
      setTimeout(clear, 500);
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 12 }}>
      {/* Cột trái: Từ vựng */}
      <div className="col" style={{ gap: 10 }}>
        <span className="eyebrow" style={{ textAlign: "center" }}>Từ</span>
        {words.map((w) => {
          const isMatched = done.includes(w);
          const isSelected = text === w;
          return (
            <button
              key={`txt-${w}`}
              type="button"
              onClick={() => choose("text", w)}
              disabled={isMatched}
              className="card"
              style={{
                height: MATCH_ROW,
                padding: "12px 14px",
                textAlign: "center",
                justifyContent: "center",
                alignItems: "center",
                border: isMatched
                  ? "2px solid var(--pos)"
                  : isSelected
                  ? error
                    ? "2px solid var(--neg)"
                    : "2px solid var(--brand)"
                  : "1.5px solid var(--line)",
                background: isMatched
                  ? "var(--grn-soft)"
                  : isSelected
                  ? error
                    ? "var(--pnk-soft)"
                    : "var(--brand-soft)"
                  : "var(--surface)",
                color: isMatched ? "var(--grn-txt)" : isSelected ? "var(--brand)" : "var(--txt)",
                fontWeight: 700,
                opacity: isMatched ? 0.6 : 1,
                transition: "all 0.2s ease",
                boxShadow: "var(--shadow-tile)",
              }}
              aria-label={`Từ ${w} ${isMatched ? "đã ghép" : isSelected ? "đang chọn" : ""}`}
            >
              {isMatched ? `✓ ${w}` : w}
            </button>
          );
        })}
      </div>

      {/* Cột phải: Video cử chỉ */}
      <div className="col" style={{ gap: 10 }}>
        <span className="eyebrow" style={{ textAlign: "center" }}>Video</span>
        {videos.map((w, n) => {
          const isMatched = done.includes(w);
          const isSelected = video === w;
          return (
            <button
              key={`vid-${w}`}
              type="button"
              onClick={() => choose("video", w)}
              disabled={isMatched}
              style={{
                height: MATCH_ROW,
                padding: 4,
                borderRadius: 16,
                border: isMatched
                  ? "2px solid var(--pos)"
                  : isSelected
                  ? error
                    ? "2px solid var(--neg)"
                    : "2px solid var(--brand)"
                  : "1.5px solid var(--line)",
                background: isMatched ? "var(--grn-soft)" : isSelected ? "var(--brand-soft)" : "#111",
                overflow: "hidden",
                position: "relative",
                cursor: isMatched ? "default" : "pointer",
                opacity: isMatched ? 0.6 : 1,
                boxShadow: "var(--shadow-tile)",
                transition: "all 0.2s ease",
              }}
              aria-label={`Video ${n + 1} ${isMatched ? "đã ghép" : isSelected ? "đang chọn" : ""}`}
            >
              {isMatched ? (
                <span style={{ color: "var(--grn-txt)", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>✓ Đã khớp</span>
              ) : (
                <LoopVideo
                  onBroken={onBroken}
                  word={w}
                  label={`Video ${n + 1}`}
                  allowScrubber={false}
                  allowSpeedToggle={false}
                  style={{ height: "100%", aspectRatio: "1 / 1", margin: "0 auto", pointerEvents: "none" }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
