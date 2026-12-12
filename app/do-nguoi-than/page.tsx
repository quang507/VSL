"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, EyeOff, RotateCcw, Users, X } from "lucide-react";
import { Bar, Btn, IconBtn, IconCircle, Pill, TopBar } from "@/components/ui";
import SampleMedia from "@/components/SampleMedia";
import { useLabels } from "@/lib/useLabels";
import { useProgress } from "@/lib/useProgress";
import { buildLessons } from "@/lib/lessons";
import { isLearned } from "@/lib/progress";
import { loadProfile } from "@/lib/profile";
import { signal } from "@/lib/feedback";
import { shuffle } from "@/lib/shuffle";

const LEN = 8;
const LEARNED = "da-thuoc";
type Step = "setup" | "act" | "pass" | "guess" | "done";

/**
 * Đố người thân: hai người, một điện thoại, không camera.
 * Người làm xem từ rồi làm ký hiệu → đưa máy → người kia chọn 1 trong 4 từ → đổi vai.
 * Không ghi vào tiến độ học: hai người dùng chung máy, không biết lượt nào là của chủ máy.
 */
export default function FamilyGamePage() {
  const router = useRouter();
  const { labels } = useLabels();
  const [progress] = useProgress();
  const lessons = useMemo(() => buildLessons(labels), [labels]);
  const learned = useMemo(() => labels.filter((w) => isLearned(progress, w)), [labels, progress]);

  const [source, setSource] = useState("");
  const [step, setStep] = useState<Step>("setup");
  const [deck, setDeck] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [peek, setPeek] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const canLearned = learned.length >= 4;
  useEffect(() => {
    if (!source && lessons.length) setSource(canLearned ? LEARNED : lessons[0].id);
  }, [source, lessons, canLearned]);

  const pool = useMemo(() => (source === LEARNED ? learned : lessons.find((l) => l.id === source)?.words ?? []), [source, learned, lessons]);
  const word = deck[idx] ?? "";
  // Lựa chọn sai lấy cùng bộ từ đang chơi (thiếu thì lấy thêm bên ngoài)
  const choices = useMemo(() => {
    if (!word) return [];
    const near = shuffle(pool.filter((w) => w !== word));
    const far = shuffle(labels.filter((w) => w !== word && !pool.includes(w)));
    return shuffle([word, ...[...near, ...far].slice(0, 3)]);
  }, [word, pool, labels]);

  const start = () => {
    setDeck(shuffle(pool).slice(0, LEN));
    setIdx(0);
    setScore(0);
    setPicked(null);
    setPeek(false);
    setStep("act");
  };
  const guess = (w: string) => {
    if (picked) return;
    const ok = w === word;
    setPicked(w);
    if (ok) setScore((s) => s + 1);
    signal(ok, { sound: false, vibrate: loadProfile().vibrate });
  };
  const next = () => {
    setPicked(null);
    setPeek(false);
    if (idx + 1 >= deck.length) setStep("done");
    else {
      setIdx(idx + 1);
      setStep("act");
    }
  };

  if (step === "setup")
    return (
      <main className="app" style={{ gap: 18 }}>
        <TopBar title="Chơi 2 người" back="/luyen-tap" />
        <h2 className="h4" id="do-bo-tu">
          Chọn từ để chơi
        </h2>
        <div className="col" style={{ gap: 10 }} role="group" aria-labelledby="do-bo-tu">
          {[...(canLearned ? [{ id: LEARNED, title: "Từ đã thuộc", n: learned.length }] : []), ...lessons.map((l) => ({ id: l.id, title: l.title, n: l.words.length }))].map((o) => {
            const on = o.id === source;
            return (
              <button
                key={o.id}
                type="button"
                className="card card--row"
                aria-pressed={on}
                onClick={() => setSource(o.id)}
                style={{ padding: "12px 16px", minHeight: 52, border: on ? "2.5px solid var(--brand)" : "2.5px solid transparent", background: on ? "var(--brand-soft)" : "var(--surface)", textAlign: "left" }}
              >
                <span className="bb grow">{o.title}</span>
                <span className="sm num">{o.n} từ</span>
              </button>
            );
          })}
        </div>
        <Btn icon={ArrowRight} onClick={start} disabled={pool.length < 1}>
          Bắt đầu
        </Btn>
      </main>
    );

  if (step === "done")
    return (
      <main className="app app--center" style={{ gap: 18 }}>
        <div className="grow" />
        <IconCircle icon={Users} size={88} bg="var(--org-soft)" fg="var(--org-txt)" />
        <h1 className="d4">
          Đoán đúng {score}/{deck.length} từ
        </h1>
        <div className="grow" />
        <Btn icon={RotateCcw} onClick={start}>
          Chơi ván nữa
        </Btn>
        <Btn level="tertiary" onClick={() => setStep("setup")}>
          Đổi bộ từ
        </Btn>
        <Btn level="ghost" href="/luyen-tap">
          Về Luyện tập
        </Btn>
      </main>
    );

  const ok = picked === word;
  const actor = (idx % 2) + 1;
  return (
    <main className="app" style={{ gap: 18 }}>
      <div className="topbar" style={{ gap: 14 }}>
        <IconBtn icon={X} label="Đóng" onClick={() => router.push("/luyen-tap")} />
        <Bar pct={(idx / deck.length) * 100} h={12} />
        <Pill bg="var(--grn-soft)" fg="var(--grn-txt)">
          {score} đúng
        </Pill>
      </div>

      {step === "act" && (
        <>
          <span className="bm">Người {actor} làm · đừng cho người kia thấy màn hình</span>
          <h1 className="d4" style={{ margin: 0 }}>
            {word}
          </h1>
          {peek ? <SampleMedia word={word} /> : null}
          <Btn level="tertiary" size="md" icon={peek ? EyeOff : Eye} onClick={() => setPeek(!peek)}>
            {peek ? "Ẩn mẫu" : "Xem mẫu"}
          </Btn>
          <div className="grow" />
          <Btn icon={ArrowRight} onClick={() => setStep("pass")}>
            Làm xong
          </Btn>
        </>
      )}

      {step === "pass" && (
        <div className="col grow" style={{ alignItems: "center", justifyContent: "center", gap: 20, textAlign: "center" }}>
          <IconCircle icon={Users} size={88} bg="var(--brand-soft)" fg="var(--acc)" />
          <h1 className="h2" style={{ margin: 0 }}>
            Đưa máy cho người {3 - actor}
          </h1>
          <Btn onClick={() => setStep("guess")}>Tôi là người {3 - actor}</Btn>
        </div>
      )}

      {step === "guess" && (
        <>
          <span className="bm">Người {3 - actor} đoán</span>
          <h1 className="h2" style={{ margin: 0 }}>
            Ký hiệu vừa rồi là gì?
          </h1>
          <div className="col" style={{ gap: 10 }}>
            {choices.map((c) => {
              const right = picked !== null && c === word;
              const wrong = picked === c && !ok;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => guess(c)}
                  className="card card--row"
                  style={{ minHeight: 60, justifyContent: "center", fontWeight: 700, fontSize: 18, color: right ? "var(--grn-txt)" : wrong ? "var(--red-txt)" : "var(--txt)", background: right ? "var(--grn-soft)" : wrong ? "var(--red-soft)" : "var(--surface)", border: `2.5px solid ${right ? "var(--grn)" : wrong ? "var(--red)" : "var(--line)"}` }}
                >
                  {right && <CheckCircle2 size={20} aria-hidden />} {c}
                </button>
              );
            })}
          </div>
          {picked && (
            <>
              <p className="bb" role="status" style={{ margin: 0, textAlign: "center", color: ok ? "var(--grn-txt)" : "var(--neg)" }}>
                {ok ? "Đúng rồi!" : `Đó là “${word}”. Cùng xem lại mẫu.`}
              </p>
              {!ok && <SampleMedia word={word} />}
              <Btn level={ok ? "positive" : "accent"} icon={ArrowRight} onClick={next}>
                {idx + 1 >= deck.length ? "Xem kết quả" : `Đổi vai: người ${3 - actor} làm`}
              </Btn>
            </>
          )}
        </>
      )}
    </main>
  );
}
