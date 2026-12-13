"use client";

import { asset } from "@/lib/base";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Award, Camera, CheckCircle2, Circle, SkipForward, X } from "lucide-react";
import CameraIntro, { useCameraIntro } from "@/components/CameraIntro";
import { MatchPairs, VideoChoices, WordChoices } from "@/components/Exercises";
import Flash from "@/components/Flash";
import LoopVideo from "@/components/LoopVideo";
import SampleMedia from "@/components/SampleMedia";
import SignCapture from "@/components/SignCapture";
import { Bar, Btn, IconBtn, Pill, TopBar } from "@/components/ui";
import type { Prediction } from "@/lib/classifier";
import { LABELS_URL, MODEL_URL, WORD_FEATURES } from "@/lib/constants";
import { fireConfetti, signal } from "@/lib/feedback";
import { buildLessons } from "@/lib/lessons";
import { buildSteps, pickWords, requeue, type Question, type Step } from "@/lib/mixedLesson";
import { lessonUrl } from "@/lib/nav";
import { loadProfile } from "@/lib/profile";
import { countLearned, emptyProgress, isCheckpointPassed, isLearned, loadProgress, recordAttempt, type Progress } from "@/lib/progress";
import { SITUATIONS } from "@/lib/situations";
import { BADGES, earnedBadgeIds } from "@/lib/badges";
import { useAutoAdvance } from "@/lib/useAutoAdvance";
import { useLabels } from "@/lib/useLabels";
import { usePrefetchCamera } from "@/lib/usePrefetchCamera";
import { isCorrect } from "@/lib/verdict";

const ASKS = 2; // mỗi từ bị hỏi hai lần: đoán nghĩa và chọn video. Đúng cả hai thì ghi là đã học

function MixedLesson() {
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const { labels, loading } = useLabels();
  const lesson = useMemo(() => buildLessons(labels).find((l) => l.id === id), [labels, id]);

  const [words, setWords] = useState<string[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [pairs, setPairs] = useState<string[]>([]); // từ đã ghép xong
  const [noVideo, setNoVideo] = useState(false); // video của câu này không tải được: cho đi tiếp, không chấm
  const [camOn, setCamOn] = useState(false);
  const [signed, setSigned] = useState<"" | "near" | "wrong" | "ok">("");
  const [misses, setMisses] = useState(0);
  const [signedWords, setSignedWords] = useState<string[]>([]);
  const [end, setEnd] = useState<{ xp: number; progress: Progress; badges: string[]; learned: string[] } | null>(null);
  const [flash, setFlash] = useState<{ kind: "ok" | "no" | null; tick: number }>({ kind: null, tick: 0 });
  const [introSeen, markIntroSeen] = useCameraIntro();
  const start = useRef<Progress>(emptyProgress()); // tiến độ lúc vào lượt, để tính XP và huy hiệu vừa được
  const passed = useRef<Record<string, number>>({});
  const missed = useRef(new Set<string>());

  const deal = () => {
    if (!lesson) return;
    const p = loadProgress();
    const ws = pickWords(lesson.words, p);
    start.current = p;
    passed.current = {};
    missed.current = new Set();
    setWords(ws);
    setSteps(buildSteps(ws, (w) => !isLearned(p, w), SITUATIONS, labels));
    setAt(0);
    setPicked(null);
    setPairs([]);
    setNoVideo(false);
    setCamOn(false);
    setSigned("");
    setMisses(0);
    setSignedWords([]);
    setEnd(null);
  };
  useEffect(deal, [lesson]); // eslint-disable-line react-hooks/exhaustive-deps

  usePrefetchCamera(!camOn);

  const step = steps[at];
  const finish = () => {
    const p = loadProgress();
    const had = earnedBadgeIds(start.current, countLearned(start.current, labels));
    const has = earnedBadgeIds(p, countLearned(p, labels));
    const learned = words.filter((w) => (passed.current[w] ?? 0) >= ASKS || signedWords.includes(w));
    setEnd({ learned, xp: p.score - start.current.score, progress: p, badges: BADGES.filter((b) => has.has(b.id) && !had.has(b.id)).map((b) => b.title) });
    fireConfetti();
  };
  const next = () => {
    setPicked(null);
    setPairs([]);
    setNoVideo(false);
    setSigned("");
    setMisses(0);
    if (at + 1 >= steps.length) finish();
    else setAt(at + 1);
  };
  // Bấm đúp: lần bấm thứ hai hay rơi trúng nút Tiếp tục vừa hiện ra, làm trôi mất kết quả hoặc một từ mới
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [at, picked, signed]);
  // Dùng bàn phím: nút vừa chọn bị khóa nên mất chỗ đứng, đưa sang nút Tiếp tục
  useEffect(() => {
    if (picked) document.querySelector<HTMLElement>(".foot-stick .btn")?.focus({ preventScroll: true });
  }, [picked]);
  const tapNext = () => {
    if (performance.now() - shownAt.current > 350) next();
  };
  // Sang câu mới thì về đầu trang. Riêng camera tự canh lấy khung của nó (CameraStage)
  useEffect(() => {
    if (step?.k !== "cam" || !camOn) window.scrollTo(0, 0);
  }, [at, end]); // eslint-disable-line react-hooks/exhaustive-deps

  const feedback = (ok: boolean) => {
    const prof = loadProfile();
    signal(ok, { sound: loadProgress().soundOn, vibrate: prof.vibrate });
    if (prof.flash) setFlash((f) => ({ kind: ok ? "ok" : "no", tick: f.tick + 1 }));
  };

  const answer = (q: Question, w: string) => {
    if (picked) return;
    const ok = w === q.w;
    setPicked(w);
    if (ok) {
      passed.current[q.w] = (passed.current[q.w] ?? 0) + 1;
      if (passed.current[q.w] === ASKS) {
        if (missed.current.has(q.w)) recordAttempt(q.w, false); // có lần sai: về hộp đầu để ôn lại sớm
        recordAttempt(q.w, true);
      }
    } else {
      missed.current.add(q.w);
      setSteps((s) => requeue(s, q));
    }
    feedback(ok);
  };

  const camWord = step?.k === "cam" ? step.w : "";
  const camDone = (ok: boolean, near = false) => {
    if (!camWord || signed === "ok") return;
    recordAttempt(camWord, ok);
    feedback(ok);
    setSigned(ok ? "ok" : near ? "near" : "wrong");
    if (ok) setSignedWords((s) => [...s, camWord]);
    else setMisses((n) => n + 1);
  };
  const onResult = (r: Prediction | null) => r && camDone(isCorrect(r, camWord), r.label === camWord);
  const auto = typeof window !== "undefined" ? loadProfile().autoSign : true;
  const adv = useAutoAdvance(auto && !end && signed === "ok", next);

  const back = lesson ? lessonUrl(lesson.id) : "/";
  if (!lesson)
    return (
      <main className="app">
        <TopBar title="Bài học" back="/" />
        {loading ? <div className="skeleton" style={{ height: 180, borderRadius: 28 }} /> : <div className="card">Không tìm thấy bài học này.</div>}
      </main>
    );

  if (end) {
    const left = lesson.words.length - countLearned(end.progress, lesson.words);
    return (
      <main className="app app--center" style={{ gap: 18 }}>
        <div className="grow" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/img/mascot_cheer.webp")} alt="" style={{ width: 132, height: 135, objectFit: "contain" }} />
        <h1 className="d4">{end.learned.length ? `Xong ${end.learned.length} từ!` : "Xong lượt này!"}</h1>
        <span className="h3" style={{ color: "var(--acc)" }}>
          +{end.xp} XP
        </span>
        {end.badges.length > 0 && (
          <Pill bg="var(--yel)" fg="var(--yel-txt)" icon={Award}>
            Huy hiệu mới: {end.badges.join(", ")}
          </Pill>
        )}
        <div className="card card--list" style={{ width: "100%", textAlign: "left" }}>
          {words.map((w) => (
            <div key={w} className="row" style={{ gap: 12, minHeight: 48 }}>
              {end.learned.includes(w) ? <CheckCircle2 size={22} color="var(--grn)" aria-label="Đã học" /> : <Circle size={22} color="var(--line)" aria-label="Chưa học xong" />}
              <span className="bb grow">{w}</span>
              {signedWords.includes(w) && <Camera size={20} color="var(--acc)" aria-label="Đã làm trước camera" />}
            </div>
          ))}
        </div>
        <div className="grow" />
        {left > 0 ? (
          <Btn icon={ArrowRight} onClick={deal}>
            Học tiếp
          </Btn>
        ) : (
          !isCheckpointPassed(end.progress, lesson.id) && (
            <Btn icon={ArrowRight} href={`/quiz?checkpoint=${lesson.id}`}>
              Thi vượt chặng
            </Btn>
          )
        )}
        <Btn level="tertiary" href={back}>
          Về bài học
        </Btn>
      </main>
    );
  }

  const asking = step?.k === "guess" || step?.k === "pick";
  const right = asking && picked === step.w;
  return (
    <main className="app" style={{ gap: 16 }}>
      <Flash kind={flash.kind} tick={flash.tick} />
      <div className="topbar" style={{ gap: 14 }}>
        <IconBtn icon={X} label="Đóng" onClick={() => router.push(back)} />
        <Bar pct={steps.length ? (at / steps.length) * 100 : 0} h={12} />
      </div>

      {step?.k === "intro" && (
        <section className="col" style={{ gap: 14, alignItems: "center" }} aria-label="Từ mới">
          <span className="bm">Từ mới</span>
          <h1 className="word-big" style={{ textAlign: "center" }}>
            {step.w}
          </h1>
          <div style={{ width: "min(100%, 50dvh)" }}>
            <SampleMedia key={at} word={step.w} slow={loadProfile().slowVideo} />
          </div>
        </section>
      )}

      {step?.k === "guess" && (
        <section className="col" style={{ gap: 14 }} aria-label="Đoán nghĩa">
          <h1 className="h2">Đây là từ nào?</h1>
          <div style={{ borderRadius: 20, overflow: "hidden", width: "min(100%, max(220px, 37dvh))", margin: "0 auto" }}>
            <LoopVideo key={at} word={step.w} onBroken={() => setNoVideo(true)} label="Video câu hỏi" allowScrubber={false} allowSpeedToggle style={{ width: "100%", aspectRatio: "1 / 1" }} />
          </div>
          <WordChoices choices={step.opts} answer={step.w} picked={picked} done={!!picked} onPick={(w) => answer(step, w)} />
        </section>
      )}

      {step?.k === "pick" && (
        <section className="col" style={{ gap: 14 }} aria-label={step.text ? "Tình huống" : "Chọn video"}>
          <h1 className="h2">{step.text ? step.text.endsWith("?") ? step.text : `${step.text} Bạn làm ký hiệu nào?` : `Video nào là “${step.w}”?`}</h1>
          <VideoChoices key={at} choices={step.opts} answer={step.w} picked={picked} onPick={(w) => answer(step, w)} onBroken={() => setNoVideo(true)} />
        </section>
      )}

      {step?.k === "match" && (
        <section className="col" style={{ gap: 14 }} aria-label="Ghép cặp">
          <h1 className="h2">Ghép từ với video</h1>
          <MatchPairs words={step.words} done={pairs} onMatch={(w) => setPairs((d) => [...d, w])} onBroken={() => setNoVideo(true)} />
        </section>
      )}

      {step?.k === "cam" && !camOn && (
        <section className="col" style={{ gap: 16 }} aria-label="Làm trước camera">
          <h1 className="h2">Giờ bạn làm thử nhé</h1>
          {introSeen ? (
            <Btn icon={Camera} onClick={() => setCamOn(true)}>
              Mở camera
            </Btn>
          ) : (
            <CameraIntro
              onStart={() => {
                markIntroSeen();
                setCamOn(true);
              }}
            />
          )}
          <Btn level="tertiary" onClick={finish}>
            Để sau
          </Btn>
        </section>
      )}

      {step?.k === "cam" && camOn && (
        <section className="col" style={{ gap: 14 }} aria-label="Làm trước camera">
          <SignCapture
            modelUrl={MODEL_URL}
            labelsUrl={LABELS_URL}
            features={WORD_FEATURES}
            target={step.w}
            heading={
              <h1 className="word-big" style={{ textAlign: "center" }}>
                {step.w}
              </h1>
            }
            onResult={onResult}
            onMiss={() => setMisses((n) => n + 1)}
            locked={signed === "ok"}
            attempted={!!signed}
            errorNote="Bạn có thể bấm Để sau."
            corner={<LoopVideo word={step.w} allowScrubber={false} label={`Video mẫu “${step.w}”`} style={{ width: "100%", height: "100%", borderRadius: 0 }} />}
          />
          {signed && (
            <p className="h3" role="status" style={{ textAlign: "center", color: signed === "ok" ? "var(--grn-txt)" : "var(--org-txt)" }}>
              {signed === "ok" ? "Chính xác!" : signed === "near" ? "Gần đúng, làm lại nhé" : "Chưa đúng, làm lại nhé"}
            </p>
          )}
          {signed === "ok" ? (
            <Btn level="positive" icon={ArrowRight} onClick={tapNext}>
              Tiếp tục{adv.counting ? ` · ${adv.left}` : ""}
            </Btn>
          ) : (
            <div className="row" style={{ gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {(signed === "near" || misses >= 3) && (
                <Btn level="tertiary" size="md" block={false} icon={CheckCircle2} onClick={() => camDone(true)}>
                  Tôi làm đúng rồi
                </Btn>
              )}
              <Btn level="tertiary" size="md" block={false} icon={SkipForward} onClick={tapNext}>
                Bỏ qua từ này
              </Btn>
              <Btn level="tertiary" size="md" block={false} onClick={finish}>
                Để sau
              </Btn>
            </div>
          )}
        </section>
      )}

      {/* Nút đi tiếp dính đáy màn hình: video to nhỏ thế nào cũng luôn thấy nút */}
      {(step?.k === "intro" || (asking && (picked || noVideo)) || (step?.k === "match" && noVideo) || (step?.k === "match" && pairs.length >= step.words.length)) && (
        <div className="foot-stick">
          {asking && picked && (
            <p className="h4" role="status" style={{ margin: 0, textAlign: "center", color: right ? "var(--grn-txt)" : "var(--neg)" }}>
              {right ? "Đúng rồi!" : `Đáp án: ${step.w}`}
            </p>
          )}
          <Btn level={asking && right ? "positive" : "accent"} icon={ArrowRight} onClick={tapNext}>
            Tiếp tục
          </Btn>
        </div>
      )}
    </main>
  );
}

export default function MixedLessonPage() {
  return (
    <Suspense fallback={<main className="app">Đang tải…</main>}>
      <MixedLesson />
    </Suspense>
  );
}
