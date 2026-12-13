"use client";

import { asset } from "@/lib/base";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { X, ArrowRight, SkipForward, RotateCcw } from "lucide-react";
import { MODEL_URL, LABELS_URL, WORD_FEATURES } from "@/lib/constants";
import SignCapture from "@/components/SignCapture";
import LoopVideo from "@/components/LoopVideo";
import { useAutoAdvance } from "@/lib/useAutoAdvance";
import { useLabels } from "@/lib/useLabels";
import { findLesson } from "@/lib/lessons";
import { recordAttempt, loadProgress, dueWords, recordCheckpoint } from "@/lib/progress";
import { signal, fireConfetti } from "@/lib/feedback";
import { loadProfile } from "@/lib/profile";
import type { Prediction } from "@/lib/classifier";
import { isCorrect } from "@/lib/verdict";
import Flash from "@/components/Flash";
import { MatchPairs, WordChoices } from "@/components/Exercises";
import { Bar, Btn, IconBtn, Pill, Ring, Sticker, Segmented } from "@/components/ui";
import { shuffle } from "@/lib/shuffle";

const QUIZ_LEN = 8;
type QuizMode = "choice" | "camera" | "match";

function QuizInner() {
  const searchParams = useSearchParams();
  const review = searchParams.get("mode") === "review";
  const checkpointId = searchParams.get("checkpoint");
  const router = useRouter();
  const { labels } = useLabels();
  // Bài thi vượt chặng chỉ hỏi từ của ĐÚNG chặng đó. Id lạ thì coi như đố vui thường.
  const stage = useMemo(() => (checkpointId ? findLesson(labels, checkpointId) : undefined), [labels, checkpointId]);
  const checkpoint = labels.length && !stage ? null : checkpointId;

  const [deck, setDeck] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [pred, setPred] = useState<Prediction | null>(null);
  const [graded, setGraded] = useState(false);
  const [quizMode, setQuizMode] = useState<QuizMode>("choice");
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ kind: "ok" | "no" | null; tick: number }>({ kind: null, tick: 0 });

  // State cho game nối cặp (Matching Pairs Mini-game)
  const [matchSet, setMatchSet] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);

  const buildDeck = (ls: string[]) => {
    if (review) return dueWords(loadProgress(), ls);
    if (stage) return shuffle(stage.words).slice(0, 5); // 5 câu cho bài thi vượt chặng
    return shuffle(ls).slice(0, QUIZ_LEN);
  };

  useEffect(() => {
    if (labels.length) {
      setDeck(buildDeck(labels));
      setMatchSet(shuffle(labels).slice(0, 4));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels, review, stage]);

  const target = deck[idx] ?? "";
  const finished = deck.length > 0 && idx >= deck.length;
  const score = results.filter(Boolean).length;

  const choices = useMemo(() => {
    if (!target || !labels.length) return [];
    const pool = labels.filter((l) => l !== target);
    const distractors = shuffle(pool).slice(0, 3);
    return shuffle([target, ...distractors]);
  }, [target, labels]);

  // Mỗi câu chỉ một kết quả, ghi theo số thứ tự câu (đổi dạng bài giữa chừng không được cộng thêm điểm)
  const record = (ok: boolean) =>
    setResults((r) => {
      const out = [...r];
      out[idx] = ok;
      return out;
    });

  const onPickChoice = (choice: string) => {
    if (graded) return;
    setSelectedChoice(choice);
    const ok = choice === target;
    const p = recordAttempt(target, ok);
    const prof = loadProfile();
    signal(ok, { sound: p.soundOn, vibrate: prof.vibrate });
    if (prof.flash) setFlash((f) => ({ kind: ok ? "ok" : "no", tick: f.tick + 1 }));
    if (ok) fireConfetti();
    record(ok);
    setGraded(true);
  };

  const onResult = (result: Prediction | null) => {
    setPred(result);
    const ok = isCorrect(result, target);
    if (result) {
      const p = recordAttempt(target, ok);
      const prof = loadProfile();
      signal(ok, { sound: p.soundOn, vibrate: prof.vibrate });
      if (prof.flash) setFlash((f) => ({ kind: ok ? "ok" : "no", tick: f.tick + 1 }));
      if (ok) fireConfetti();
    }
    record(ok);
    setGraded(true);
  };

  const next = () => {
    setIdx((i) => i + 1);
    setPred(null);
    setSelectedChoice(null);
    setGraded(false);
  };
  const skip = () => {
    record(false);
    next();
  };
  const restart = () => {
    setDeck(buildDeck(labels));
    setIdx(0);
    setResults([]);
    setPred(null);
    setSelectedChoice(null);
    setGraded(false);
  };

  const correct = graded
    ? !!results[idx]
    : quizMode === "camera"
    ? isCorrect(pred, target)
    : selectedChoice === target;
  const auto = typeof window !== "undefined" ? loadProfile().autoSign : true;
  const adv = useAutoAdvance(auto && graded && correct && !finished && quizMode !== "match", () => next());

  // R2 · Vượt chặng: đạt ≥80% thì ghi lại để mở khóa chặng kế trên bản đồ (bền qua tắt app đột ngột)
  useEffect(() => {
    if (finished && checkpoint && deck.length > 0) {
      const pct = Math.round((score / deck.length) * 100);
      if (pct >= 80) recordCheckpoint(checkpoint);
    }
  }, [finished, checkpoint, score, deck.length]);

  if (review && labels.length > 0 && deck.length === 0)
    return (
      <main className="app app--center">
        <div className="topbar" style={{ width: "100%" }}>
          <IconBtn icon={X} label="Đóng" onClick={() => router.push("/luyen-tap")} />
        </div>
        <div className="grow" />
        <Sticker src={asset("/img/mascot_peace.webp")} size={168} border="var(--grn-bd)" />
        <h1 className="h2">Chưa có từ nào đến hạn ôn</h1>
        <p className="bm" style={{ margin: 0 }}>
          Học thêm từ mới, rồi quay lại sau để ôn cho nhớ lâu nhé.
        </p>
        <div className="grow" />
        <Btn href="/">Học từ mới</Btn>
      </main>
    );

  if (finished) {
    const pct = Math.round((score / deck.length) * 100);
    return (
      <main className="app app--center" style={{ gap: 18 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cloud" src={asset("/img/cloud.png")} alt="" />
        <div className="grow" />
        <Pill bg={pct >= 80 ? "var(--grn-soft)" : "var(--org-soft)"} fg={pct >= 80 ? "var(--grn-txt)" : "var(--org-txt)"}>
          {checkpoint ? "Bài thi vượt chặng" : review ? "Hoàn thành phiên ôn" : "Hoàn thành đố vui"}
        </Pill>
        <Ring pct={pct} color={pct >= 80 ? "var(--grn)" : "var(--org)"} size={176} thick={18}>
          <span className="d3">{pct}%</span>
          <span className="sm">
            {score}/{deck.length} câu đúng
          </span>
        </Ring>
        <h1 className="d4">{checkpoint ? (pct >= 80 ? "Đạt chuẩn vượt chặng!" : "Chưa đạt, hãy thử lại!") : pct === 100 ? "Tuyệt đối!" : pct >= 80 ? "Giỏi lắm!" : pct >= 50 ? "Khá lắm!" : "Cố lên nhé!"}</h1>
        <p className="bm" style={{ margin: 0 }}>
          {checkpoint && pct >= 80 ? "Đã mở chặng tiếp theo." : pct >= 80 ? "Bạn nhớ ký hiệu rất tốt." : "Xem lại mẫu những từ sai rồi thử lại."}
        </p>
        <div className="card" style={{ width: "100%", textAlign: "left" }}>
          {deck.map((w, i) => (
            <div key={w} className="row row--between">
              <span className="bm" style={{ color: "var(--txt)" }}>
                {w}
              </span>
              <Pill bg={results[i] ? "var(--grn-soft)" : "var(--red-soft)"} fg={results[i] ? "var(--grn-txt)" : "var(--red-txt)"}>
                {results[i] ? "Đúng" : "Sai"}
              </Pill>
            </div>
          ))}
        </div>
        <div className="grow" />
        <Btn icon={RotateCcw} onClick={restart}>
          {checkpoint ? "Thi lại chặng" : review ? "Ôn lại" : "Chơi lại"}
        </Btn>
        <Btn level="tertiary" href="/">
          Về Lộ trình
        </Btn>
      </main>
    );
  }

  return (
    <main className="app" style={{ gap: 16 }}>
      <Flash kind={flash.kind} tick={flash.tick} />
      <div className="topbar" style={{ gap: 14 }}>
        <IconBtn icon={X} label="Đóng" onClick={() => router.push(checkpoint ? "/" : "/luyen-tap")} />
        <Bar pct={deck.length ? (idx / deck.length) * 100 : 0} h={12} />
        <Pill bg="var(--grn-soft)" fg="var(--grn-txt)">
          {score} đúng
        </Pill>
      </div>

      {checkpoint && (
        <div className="row row--between">
          <span className="h4">Thi vượt chặng</span>
          <span className="bb">Cần đúng 80%</span>
        </div>
      )}

      <Segmented<QuizMode>
        label="Dạng bài tập"
        value={quizMode}
        onChange={(m) => {
          setQuizMode(m);
          if (graded) return; // câu này đã chấm: giữ kết quả, không cho làm lại bằng dạng khác
          setSelectedChoice(null);
          setPred(null);
        }}
        items={[
          { v: "choice", label: "Đoán từ" },
          ...(checkpoint ? [] : [{ v: "match" as const, label: "Ghép cặp" }]), // ghép cặp không tính điểm thi
          { v: "camera", label: "Làm trước camera" },
        ]}
      />

      {quizMode !== "match" && <div className="row" style={{ gap: 6 }} aria-hidden>
        {deck.map((_, i) => (
          <span
            key={i}
            style={{
              flex: 1,
              height: 8,
              borderRadius: 99,
              background: i === idx && !graded ? "var(--brand)" : results[i] === true ? "var(--grn)" : results[i] === false ? "var(--red)" : "var(--neu)",
            }}
          />
        ))}
      </div>}

      {quizMode === "match" ? (
        <section className="col" style={{ gap: 16 }} aria-label="Ghép cặp phản xạ">
          <div className="col col--tight">
            <h1 className="h3" style={{ margin: 0 }}>Ghép từ với video</h1>
          </div>

          <MatchPairs
            key={matchSet.join()}
            words={matchSet}
            done={matched}
            onMatch={(w) => {
              recordAttempt(w, true);
              setMatched((m) => [...m, w]);
            }}
          />

          {matched.length === matchSet.length && matchSet.length > 0 && (
            <div className="card" style={{ background: "var(--grn-soft)", borderColor: "var(--grn)", padding: "16px 20px", alignItems: "center", textAlign: "center", gap: 12 }}>
              <span className="h3" style={{ color: "var(--grn-txt)", margin: 0 }}>Ghép đúng hết!</span>
              <Btn
                onClick={() => {
                  setMatchSet(shuffle(labels).slice(0, 4));
                  setMatched([]);
                }}
                icon={RotateCcw}
              >
                Chơi ván tiếp theo
              </Btn>
            </div>
          )}
        </section>
      ) : quizMode === "choice" ? (
        <section className="col" style={{ gap: 14 }} aria-label="Nhìn ký hiệu đoán nghĩa">
          <div className="col col--tight">
            <span className="bm">
              {review ? "Ôn tập · " : "Đố vui · "}Câu {Math.min(idx + 1, deck.length)}/{deck.length}
            </span>
            <h1 className="h3" style={{ margin: 0 }}>Video này có nghĩa là gì?</h1>
          </div>

          {/* Video mẫu vuông: giữ đúng tỉ lệ, đừng kéo rộng hết cỡ rồi cắt (mất bàn tay đặt thấp là không đoán nổi) */}
          <div style={{ borderRadius: 20, overflow: "hidden", background: "#000", position: "relative", width: "min(100%, 46dvh)", margin: "0 auto" }}>
            <LoopVideo
              word={target}
              label="Video câu hỏi"
              slow
              allowSpeedToggle
              style={{ width: "100%", aspectRatio: "1 / 1", display: "block" }}
            />
          </div>

          <WordChoices choices={choices} answer={target} picked={selectedChoice} done={graded} onPick={onPickChoice} />

          {graded && (
            <div className="card card--row" style={{ padding: "14px 16px", background: correct ? "var(--grn-soft)" : "var(--red-soft)", borderColor: correct ? "var(--grn)" : "var(--red)" }}>
              <span className="bb" style={{ color: correct ? "var(--grn-txt)" : "var(--red-txt)" }}>
                {correct ? "Chính xác! Bạn nhớ ký hiệu rất tốt." : `Chưa đúng. Ký hiệu này có nghĩa là “${target}”.`}
              </span>
            </div>
          )}
        </section>
      ) : (
        <section className="col" style={{ gap: 14 }} aria-label="Luyện với camera">
          <div className="col col--tight">
            <span className="bm">
              {review ? "Ôn tập · " : "Đố vui · "}Câu {Math.min(idx + 1, deck.length)}/{deck.length} · Hãy làm ký hiệu từ
            </span>
          </div>

          <SignCapture modelUrl={MODEL_URL} labelsUrl={LABELS_URL} features={WORD_FEATURES} onResult={onResult} locked={graded} manualLabel="Bắt đầu" errorNote="Bạn có thể bỏ qua câu này." target={target} heading={<h1 className="word-big" style={{ textAlign: "center" }}>{target || "…"}</h1>} />

          {pred && (
            <section className="card card--row" aria-live="polite" style={{ border: `2.5px solid ${correct ? "var(--grn)" : "var(--red)"}` }}>
              <Ring pct={Math.round(pred.confidence * 100)} color={correct ? "var(--grn)" : "var(--org)"} size={64} thick={8}>
                <span className="sm" style={{ color: "var(--txt)" }}>
                  {Math.round(pred.confidence * 100)}%
                </span>
              </Ring>
              <div className="col col--tight grow">
                <span className="h4">{correct ? "Đúng rồi!" : "Chưa đúng"}</span>
                {!correct && (
                  <span className="bm">
                    App nhận ra: <b style={{ color: "var(--txt)" }}>{pred.label}</b>
                  </span>
                )}
              </div>
            </section>
          )}
        </section>
      )}

      {graded && quizMode !== "match" && (
        <Btn level={correct ? "positive" : "accent"} icon={ArrowRight} onClick={next}>
          {idx + 1 >= deck.length ? "Xem kết quả" : "Câu tiếp theo"}
          {adv.counting ? ` · ${adv.left}` : ""}
        </Btn>
      )}
      {!graded && quizMode !== "match" && deck.length > 0 && (
        <Btn level="ghost" size="sm" icon={SkipForward} onClick={skip}>
          Bỏ qua câu này
        </Btn>
      )}
    </main>
  );
}

export default function QuizPage() {
  return (
    <Suspense fallback={<main className="app">Đang tải…</main>}>
      <QuizInner />
    </Suspense>
  );
}
