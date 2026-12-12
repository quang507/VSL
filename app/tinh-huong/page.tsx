"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, RotateCcw, X, XCircle } from "lucide-react";
import { Bar, Btn, IconBtn, Pill, Ring } from "@/components/ui";
import LoopVideo from "@/components/LoopVideo";
import { SITUATIONS, type Situation } from "@/lib/situations";
import { shuffle } from "@/lib/shuffle";
import { isLearned, loadProgress, recordAttempt } from "@/lib/progress";
import { loadProfile } from "@/lib/profile";
import { signal } from "@/lib/feedback";
import { practiceUrl } from "@/lib/nav";

const LEN = 8;

/** Tình huống: đọc một cảnh rồi chọn ký hiệu hợp nhất. Cảnh có đáp án là từ đã thuộc ra trước. */
export default function SituationsPage() {
  const router = useRouter();
  const [deck, setDeck] = useState<Situation[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);

  const deal = () => {
    const p = loadProgress();
    const known = SITUATIONS.filter((s) => isLearned(p, s.answer));
    const fresh = SITUATIONS.filter((s) => !isLearned(p, s.answer));
    setDeck([...shuffle(known), ...shuffle(fresh)].slice(0, LEN));
    setIdx(0);
    setPicked(null);
    setHint(false);
    setResults([]);
  };
  useEffect(deal, []);

  const cur = deck[idx];
  const choices = useMemo(() => (cur ? shuffle([cur.answer, ...cur.wrong]) : []), [cur]);
  const finished = deck.length > 0 && idx >= deck.length;

  const pick = (w: string) => {
    if (picked || !cur) return;
    const ok = w === cur.answer;
    setPicked(w);
    setResults((r) => [...r, ok]);
    // Xem chữ rồi mới chọn thì không tính là đã thuộc ký hiệu
    const p = hint ? loadProgress() : recordAttempt(cur.answer, ok);
    signal(ok, { sound: p.soundOn, vibrate: loadProfile().vibrate });
  };
  const next = () => {
    setIdx((i) => i + 1);
    setPicked(null);
    setHint(false);
  };

  if (finished) {
    const score = results.filter(Boolean).length;
    const missed = deck.filter((_, i) => !results[i]).map((s) => s.answer);
    return (
      <main className="app app--center" style={{ gap: 18 }}>
        <div className="grow" />
        <Ring pct={(score / deck.length) * 100} color="var(--grn)" size={160} thick={16}>
          <span className="d3">
            {score}/{deck.length}
          </span>
        </Ring>
        <h1 className="d4">{missed.length ? "Xong rồi!" : "Đúng hết!"}</h1>
        {missed.length > 0 && (
          <div className="card" style={{ width: "100%", textAlign: "left" }}>
            <span className="bb">Xem lại</span>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {missed.map((w) => (
                <Btn key={w} href={practiceUrl(w)} level="tertiary" size="md" block={false}>
                  {w}
                </Btn>
              ))}
            </div>
          </div>
        )}
        <div className="grow" />
        <Btn icon={RotateCcw} onClick={deal}>
          Chơi lại
        </Btn>
        <Btn level="tertiary" href="/luyen-tap">
          Về Luyện tập
        </Btn>
      </main>
    );
  }

  const ok = picked === cur?.answer;
  return (
    <main className="app" style={{ gap: 16 }}>
      <div className="topbar" style={{ gap: 14 }}>
        <IconBtn icon={X} label="Đóng" onClick={() => router.push("/luyen-tap")} />
        <Bar pct={deck.length ? (idx / deck.length) * 100 : 0} h={12} />
        <Pill bg="var(--grn-soft)" fg="var(--grn-txt)">
          {results.filter(Boolean).length} đúng
        </Pill>
      </div>
      <div className="col col--tight">
        <span className="bm">
          Câu {Math.min(idx + 1, deck.length)}/{deck.length || "…"}
        </span>
        <h1 className="h2" style={{ margin: 0 }}>
          {cur?.text ?? "…"}
        </h1>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, maxWidth: 560, width: "100%", margin: "0 auto" }}>
        {choices.map((w, n) => {
          const right = w === cur.answer;
          const show = picked !== null;
          const border = show && right ? "var(--grn)" : show && w === picked ? "var(--red)" : "var(--line)";
          return (
            <button
              key={w}
              type="button"
              onClick={() => pick(w)}
              disabled={show}
              aria-label={show || hint ? w : `Ký hiệu ${n + 1}`}
              className="card"
              style={{ padding: 6, gap: 6, border: `3px solid ${border}`, alignItems: "stretch", opacity: show && !right && w !== picked ? 0.55 : 1 }}
            >
              <LoopVideo word={w} label={show || hint ? w : `Video ${n + 1}`} allowScrubber={false} allowSpeedToggle={false} style={{ width: "100%", aspectRatio: "1 / 1", borderRadius: 14, pointerEvents: "none" }} />
              {(show || hint) && (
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

      {picked ? (
        <>
          <p className="bb" role="status" style={{ margin: 0, textAlign: "center", color: ok ? "var(--grn-txt)" : "var(--neg)" }}>
            {ok ? "Đúng rồi!" : `Đáp án: ${cur.answer}`}
          </p>
          <Btn level={ok ? "positive" : "accent"} icon={ArrowRight} onClick={next}>
            {idx + 1 >= deck.length ? "Xem kết quả" : "Câu tiếp theo"}
          </Btn>
        </>
      ) : (
        !hint && (
          <Btn level="ghost" size="sm" icon={Eye} onClick={() => setHint(true)}>
            Hiện chữ
          </Btn>
        )
      )}
    </main>
  );
}
