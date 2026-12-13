"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Camera, Eye, SkipForward, Award, ChevronLeft, Volume2, Share2, Columns2, CheckCircle2 } from "lucide-react";
import { MODEL_URL, LABELS_URL, WORD_FEATURES } from "@/lib/constants";
import { recordAttempt, loadProgress, countLearned } from "@/lib/progress";
import { findLesson } from "@/lib/lessons";
import { useLabels } from "@/lib/useLabels";
import { useCanSpeak } from "@/lib/useCanSpeak";
import { practiceUrl, lessonUrl } from "@/lib/nav";
import { signal, speakVietnamese, fireConfetti } from "@/lib/feedback";
import { BADGES, earnedBadgeIds } from "@/lib/badges";
import { loadProfile } from "@/lib/profile";
import type { Prediction } from "@/lib/classifier";
import { isCorrect } from "@/lib/verdict";
import { publicUrl, share } from "@/lib/share";
import { usePrefetchCamera } from "@/lib/usePrefetchCamera";
import SignCapture from "@/components/SignCapture";
import SelfCompare from "@/components/SelfCompare";
import CameraIntro, { useCameraIntro } from "@/components/CameraIntro";
import LoopVideo from "@/components/LoopVideo";
import { useAutoAdvance } from "@/lib/useAutoAdvance";
import SampleMedia from "@/components/SampleMedia";
import Flash from "@/components/Flash";
import SaveBtn from "@/components/SaveBtn";
import { Bar, Btn, IconBtn, IconCircle, Segmented, TopBar } from "@/components/ui";

function PracticeInner() {
  const params = useSearchParams();
  const router = useRouter();
  // Link chép từ máy Mac có thể ở dạng tách dấu (NFD) → đưa về NFC cho khớp tên từ, tên file video
  const target = (params.get("word") ?? "").normalize("NFC").trim();
  const lessonId = params.get("lesson") ?? "";

  const [pred, setPred] = useState<Prediction | null>(null);
  const [done, setDone] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [step, setStep] = useState<"demo" | "mirror" | "practice">("demo");
  const [newBadge, setNewBadge] = useState<string | null>(null);
  usePrefetchCamera(step === "demo");
  const [flash, setFlash] = useState<{ kind: "ok" | "no" | null; tick: number }>({ kind: null, tick: 0 });
  const slow = typeof window !== "undefined" ? loadProfile().slowVideo : false;
  const auto = typeof window !== "undefined" ? loadProfile().autoSign : true;
  const [introSeen, startCamera] = useCameraIntro();
  const canSpeak = useCanSpeak();

  useEffect(() => {
    if (!newBadge) return;
    const t = setTimeout(() => setNewBadge(null), 5000);
    return () => clearTimeout(t);
  }, [newBadge]);

  useEffect(() => {
    setPred(null);
    setDone(false);
  }, [target]);

  const { labels } = useLabels();
  const lesson = useMemo(() => (lessonId ? findLesson(labels, lessonId) : undefined), [labels, lessonId]);
  const idx = lesson ? lesson.words.indexOf(target) : -1;
  const nextWord = lesson && idx >= 0 && idx + 1 < lesson.words.length ? lesson.words[idx + 1] : null;

  // Một lần ký vừa được chấm (tự chấm hoặc bấm nút). null = không thấy tay.
  const onResult = (result: Prediction | null) => {
    setPred(result);
    setDone(false);
    if (result) {
      const ok = isCorrect(result, target);
      if (ok) setFailCount(0);
      else setFailCount((c) => c + 1);
      const before = loadProgress();
      const badgesBefore = earnedBadgeIds(before, countLearned(before, labels));
      const after = recordAttempt(target, ok);
      const prof = loadProfile();
      signal(ok, { sound: after.soundOn, vibrate: prof.vibrate });
      if (prof.flash) setFlash((f) => ({ kind: ok ? "ok" : "no", tick: f.tick + 1 }));
      if (ok) fireConfetti();
      const badgesAfter = earnedBadgeIds(after, countLearned(after, labels));
      const fresh = [...badgesAfter].find((id) => !badgesBefore.has(id));
      if (fresh) setNewBadge(fresh);
      setDone(true);
    }
  };

  // stay = giữ nguyên bước camera (tự chấm: sang từ mới là ký luôn, video mẫu nằm ở góc khung)
  const goTo = (word: string, stay = false) => {
    setPred(null);
    setDone(false);
    setStep(stay ? "practice" : "demo");
    setNewBadge(null);
    setFailCount(0);
    router.replace(practiceUrl(word, lessonId || undefined), { scroll: !stay }); // replace: Back thoát khỏi bài, không lùi qua từng từ đã học
  };

  // Người học tự xác nhận đã ký giống mẫu (app chưa chắc, hoặc tự so với mẫu)
  const selfPass = () => {
    setStep("practice");
    onResult({ label: target, confidence: 1 });
  };

  const correct = isCorrect(pred, target);
  // Ký đúng ở chế độ tự chấm → đếm 3 giây rồi tự sang từ tiếp theo; từ cuối thì về trang bài học (huỷ được)
  const adv = useAutoAdvance(auto && correct && !!lesson, () => {
    if (nextWord) goTo(nextWord, true);
    else if (lesson) router.replace(lessonUrl(lesson.id));
  });
  // Bấm "Ở lại từ này" là muốn tập tiếp → mở lại camera chấm, không khoá nữa
  const stayed = auto && correct && !!lesson && !adv.counting;
  const confPct = pred ? Math.round(pred.confidence * 100) : 0;
  // AI đã nhận ra đúng từ đang tập nhưng chưa đủ chắc: không được báo như thể người dùng ký từ khác
  const nearMiss = !!pred && !correct && pred.label === target;
  const badge = BADGES.find((b) => b.id === newBadge);

  const shareWord = async () => {
    if (!target) return;
    const r = await share({ title: `Học ký hiệu từ: ${target}`, text: `Cùng học từ ngôn ngữ ký hiệu “${target}” với tôi nhé!`, url: publicUrl(window.location) });
    if (r === "copied") alert("Đã sao chép link bài học để gửi cho người thân!");
  };

  if (labels.length > 0 && !labels.includes(target))
    return (
      <main className="app">
        <TopBar title="Luyện ký hiệu" back="/tu-dien" />
        <div className="card">{target ? `Chưa có bài luyện cho “${target}”.` : "Chưa chọn từ để luyện."}</div>
        <Btn href="/tu-dien">Chọn từ khác</Btn>
      </main>
    );

  // Ở bước Chấm điểm, tên từ nằm ngay trên khung camera (màn hình tự cuộn xuống đó)
  const onCamera = step === "practice" && introSeen;
  const heading = (
    <div className="row" style={{ gap: 12, alignItems: "center", justifyContent: onCamera ? "center" : undefined }}>
      <h1 className="word-big" style={{ textAlign: onCamera ? "center" : undefined }}>{target || "—"}</h1>
      {target && canSpeak && (
        <button
          type="button"
          className="icon-circle"
          style={{ width: 44, height: 44, border: "none", background: "var(--brand-soft)", color: "var(--acc)", flex: "none" }}
          onClick={() => speakVietnamese(target)}
          aria-label={`Nghe phát âm từ “${target}”`}
        >
          <Volume2 size={22} aria-hidden />
        </button>
      )}
    </div>
  );

  return (
    <main className="app" style={{ gap: 18 }}>
      <Flash kind={flash.kind} tick={flash.tick} />
      {badge && (
        <button type="button" className="toast" onClick={() => setNewBadge(null)} style={{ border: "none", textAlign: "left" }}>
          <IconCircle icon={Award} bg="var(--yel)" fg="var(--yel-txt)" />
          <span className="col col--tight">
            <span className="bb">Huy hiệu mới: {badge.title}</span>
            <span className="sm">{badge.desc}</span>
          </span>
        </button>
      )}

      <div className="topbar" style={{ gap: 14 }}>
        <IconBtn icon={ChevronLeft} label="Quay lại" onClick={() => router.push(lesson ? lessonUrl(lesson.id) : "/tu-dien")} />
        <div className="col col--tight grow">
          <span className="sm">{lesson ? `${lesson.title} · ${idx + 1}/${lesson.words.length}` : "Luyện ký hiệu"}</span>
          {lesson && <Bar pct={((idx + (correct ? 1 : 0)) / lesson.words.length) * 100} h={8} />}
        </div>
        <div className="row" style={{ gap: 8, alignItems: "center" }}>
          <button
            type="button"
            className="icon-circle"
            style={{ width: 44, height: 44, border: "none", background: "var(--surface)", boxShadow: "var(--shadow-tile)", color: "var(--txt)" }}
            onClick={shareWord}
            aria-label="Chia sẻ bài học cho người thân"
          >
            <Share2 size={20} aria-hidden />
          </button>
          {target && <SaveBtn word={target} />}
        </div>
      </div>

      {!onCamera && heading}

      <Segmented
        label="Bước"
        value={step}
        onChange={(v) => setStep(v as "demo" | "mirror" | "practice")}
        items={[
          { v: "demo", label: "Xem mẫu" },
          { v: "mirror", label: "Tự quay" },
          { v: "practice", label: "Chấm điểm" },
        ]}
      />

      {step === "demo" ? (
        <>
          {/* Màn laptop thấp: thu video để nút bên dưới vẫn nằm trong màn hình */}
          <div style={{ width: "min(100%, max(260px, 46dvh))", margin: "0 auto" }}>
            <SampleMedia word={target} slow={slow} />
          </div>
          {/* Xếp dọc: hai nút cạnh nhau bị xuống dòng chữ trên điện thoại 390px */}
          <div className="col" style={{ gap: 10 }}>
            <Btn icon={Camera} onClick={() => setStep("practice")}>
              Làm trước camera
            </Btn>
            <Btn level="tertiary" size="md" icon={Columns2} onClick={() => setStep("mirror")}>
              Tự quay để so
            </Btn>
          </div>
        </>
      ) : !introSeen ? (
        <CameraIntro onStart={startCamera} />
      ) : step === "mirror" ? (
        <SelfCompare sample={<div style={{ width: "min(100%, 30dvh)", margin: "0 auto" }}><SampleMedia word={target} slow={slow} /></div>} onGoPractice={() => setStep("practice")} onSelfPass={selfPass} />
      ) : (
        <>
          <SignCapture
            modelUrl={MODEL_URL}
            labelsUrl={LABELS_URL}
            features={WORD_FEATURES}
            target={target}
            heading={heading}
            onResult={onResult}
            onMiss={() => setFailCount((c) => c + 1)}
            locked={correct && !!lesson && !stayed}
            attempted={done}
            errorNote="Bạn vẫn xem được video mẫu."
            corner={target ? <LoopVideo word={target} allowScrubber={false} allowSpeedToggle={false} label={`Video mẫu “${target}”`} style={{ width: "100%", height: "100%", borderRadius: 0 }} /> : undefined}
          />

          {/* Báo hiệu thị giác góc rộng (Far-Distance Feedback Banner) cho người Điếc đứng xa 1.5m */}
          {pred && (
            <div
              style={{
                width: "100%",
                padding: "16px 20px",
                borderRadius: 20,
                background: correct ? "var(--pos)" : nearMiss ? "var(--warn)" : "var(--neg)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                boxShadow: correct
                  ? "0 10px 30px rgba(0, 99, 38, 0.35)"
                  : "0 10px 30px rgba(149, 19, 0, 0.35)",
                animation: "pop 0.25s ease-out",
              }}
              aria-live="assertive"
            >
              <div className="row" style={{ gap: 14, alignItems: "center" }}>
                <span
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 26,
                  }}
                  aria-hidden
                >
                  {correct ? "✓" : nearMiss ? "≈" : "✗"}
                </span>
                <div className="col col--tight">
                  <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>
                    {correct ? "CHÍNH XÁC! +10 XP" : nearMiss ? "GẦN ĐÚNG" : "CHƯA ĐÚNG"}
                  </span>
                  <span style={{ fontSize: 22, fontWeight: 700 }}>
                    {correct || nearMiss ? target : `App thấy: ${pred.label}`}
                  </span>
                </div>
              </div>
              <span style={{ fontSize: 24, fontWeight: 800 }}>{confPct}%</span>
            </div>
          )}

          {/* "Gần đúng" không phải ngõ cụt: tự quay để so hoặc tự ghi nhận ngay lần đầu (docs/NGHIEN_CUU_UX.md F3, F4).
              App không nhận ra thì chờ 3 lần trượt, không để người học làm mãi mà không có lối đi tiếp. */}
          {!correct && (nearMiss || failCount >= 3) && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              <Btn level="tertiary" size="md" block={false} icon={Columns2} onClick={() => setStep("mirror")}>
                Tự quay để so
              </Btn>
              <Btn level="tertiary" size="md" block={false} icon={CheckCircle2} onClick={selfPass}>
                Tôi làm đúng rồi
              </Btn>
            </div>
          )}
          {correct && lesson && (
            <>
              {nextWord ? (
                <Btn level="positive" icon={SkipForward} onClick={() => goTo(nextWord, auto)}>
                  Từ tiếp theo: {nextWord}
                  {adv.counting ? ` · ${adv.left}` : ""}
                </Btn>
              ) : (
                <Btn level="positive" href={lessonUrl(lesson.id)}>
                  Hoàn thành “{lesson.title}”{adv.counting ? ` · ${adv.left}` : ""}
                </Btn>
              )}
              {adv.counting && (
                <Btn level="ghost" size="sm" onClick={adv.cancel}>
                  Ở lại từ này
                </Btn>
              )}
            </>
          )}
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <Btn level="tertiary" size="md" icon={Eye} onClick={() => setStep("demo")}>
              Xem lại mẫu
            </Btn>
            {nextWord && !correct && (
              <Btn level="tertiary" size="md" icon={SkipForward} onClick={() => goTo(nextWord)}>
                Bỏ qua
              </Btn>
            )}
          </div>
        </>
      )}
    </main>
  );
}

export default function PracticePage() {
  return (
    <Suspense fallback={<main className="app">Đang tải…</main>}>
      <PracticeInner />
    </Suspense>
  );
}
