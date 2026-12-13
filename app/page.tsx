"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Gift } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import Faces from "@/components/Faces";
import LoopVideo from "@/components/LoopVideo";
import { Btn } from "@/components/ui";
import { buildLessons } from "@/lib/lessons";
import { useLabels } from "@/lib/useLabels";
import { useProgress } from "@/lib/useProgress";
import { useProfile } from "@/lib/profile";
import { countLearned, dayStreak, isLearned, todayCount, dueWords, isCheckpointPassed, isLessonUnlocked, isChestClaimed, claimChest, setDailyGoal } from "@/lib/progress";
import { fireConfetti, signal } from "@/lib/feedback";
import { learnUrl, lessonUrl } from "@/lib/nav";
import { thumbUrl } from "@/lib/theme";

// Hỏi sau 3 từ đầu tiên, không hỏi lúc mới mở app (docs/NGHIEN_CUU_UX.md mục 8)
const GOALS = [
  { v: 3, t: "Nhẹ nhàng" },
  { v: 5, t: "Đều đặn" },
  { v: 10, t: "Nghiêm túc" },
  { v: 15, t: "Tăng tốc" },
];
const ASK_GOAL_AFTER = 3;

/** Trang chủ: người làm mẫu của từ sắp học ở trên, cả chặng là ảnh từng người ở dưới (chưa học thì xám). */
export default function Home() {
  const router = useRouter();
  const { profile, ready, update } = useProfile();
  const { labels, loading } = useLabels();
  const [progress, setProgress] = useProgress();

  useEffect(() => {
    if (ready && !profile.onboarded) router.replace("/chao-mung");
  }, [ready, profile.onboarded, router]);

  const lessons = useMemo(() => buildLessons(labels), [labels]);
  const streak = dayStreak(progress);
  const today = todayCount(progress);
  const goal = progress.dailyGoal;
  const learned = (w: string) => isLearned(progress, w);

  // Chặng đang học = chặng đầu tiên chưa thuộc hết HOẶC chưa vượt Checkpoint (để nhắc người học thi vượt chặng).
  const current =
    lessons.find((l) => countLearned(progress, l.words) < l.words.length || !isCheckpointPassed(progress, l.id)) ??
    lessons[lessons.length - 1];
  const stageIdx = current ? lessons.indexOf(current) : 0;
  const curWordIdx = current ? Math.max(0, current.words.findIndex((w) => !learned(w))) : 0;
  const nextWord = current?.words[curWordIdx];
  const done = current ? countLearned(progress, current.words) : 0;
  const stageComplete = !!current && done >= current.words.length;
  const stagePassed = !!current && isCheckpointPassed(progress, current.id);
  const due = dueWords(progress, labels).length;
  const [heroBroken, setHeroBroken] = useState(""); // từ không tải được video: để lại ảnh
  // Rương sau mỗi 4 từ: id ổn định theo chặng để không nhận thưởng lại. Chỉ hiện khi nhận được.
  const chest =
    current &&
    Array.from({ length: Math.floor(current.words.length / 4) }, (_, i) => i + 1).find(
      (n) => learned(current.words[n * 4 - 1]) && !isChestClaimed(progress, `${current.id}-chest-${n}`)
    );

  return (
    <main className="app app--nav app--plain">
      <h1 className="sr-only">Lộ trình học</h1>
      <header className="home-top">
        <Link href="/ho-so" aria-label={`Chuỗi ${streak} ngày, xem hồ sơ`}>
          Chuỗi {streak} ngày
        </Link>
        <span className="num">
          Hôm nay đúng {Math.min(today, goal)}/{goal} lần
        </span>
      </header>

      {loading && <div className="skeleton bleed" style={{ height: "36dvh", borderRadius: 0 }} />}

      {current && nextWord && !stageComplete && (
        <section className="home-next" aria-label="Tiếp tục học">
          <div className="home-hero bleed">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbUrl(nextWord)} alt="" style={{ transform: profile.leftHanded ? "scaleX(-1)" : undefined }} />
            {heroBroken !== nextWord && <LoopVideo decor word={nextWord} allowScrubber={false} onBroken={() => setHeroBroken(nextWord)} />}
          </div>
          <div className="home-act">
            <h2 className="home-word">{nextWord}</h2>
            <Btn href={learnUrl(current.id)}>Học tiếp</Btn>
            {due > 0 && (
              <Btn level="tertiary" href="/the-ghi-nho">
                Ôn lại {due} từ
              </Btn>
            )}
          </div>
        </section>
      )}

      {/* Đã học hết từ nhưng chưa thi: thay cho "Học tiếp" */}
      {current && stageComplete && !stagePassed && (
        <section className="home-next" aria-label="Thi vượt chặng">
          <div className="home-crowd bleed" aria-hidden>
            {current.words.slice(0, 4).map((w) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={w} src={thumbUrl(w)} alt="" />
            ))}
          </div>
          <div className="home-act">
            <h2 className="home-word">Thi vượt chặng</h2>
            <p className="home-note">Đúng 80% là mở chặng sau.</p>
            <Btn href={`/quiz?checkpoint=${current.id}`}>Bắt đầu thi</Btn>
          </div>
        </section>
      )}

      {/* Người mới chọn mức mỗi ngày sau khi đã làm đúng vài từ */}
      {profile.goalAsked === false && countLearned(progress, labels) >= ASK_GOAL_AFTER && (
        <section className="col" aria-labelledby="goal-ask">
          <h2 id="goal-ask" className="h4">
            Mỗi ngày bạn muốn làm đúng bao nhiêu lần?
          </h2>
          <div className="row wrap" style={{ gap: 8 }}>
            {GOALS.map((g) => (
              <Btn
                key={g.v}
                level={g.v === 5 ? "accent" : "tertiary"}
                size="md"
                block={false}
                onClick={() => {
                  setProgress(setDailyGoal(g.v));
                  update({ goalAsked: true });
                }}
                ariaLabel={`${g.v} lần mỗi ngày, ${g.t.toLowerCase()}`}
              >
                {g.v} · {g.t}
              </Btn>
            ))}
          </div>
        </section>
      )}

      {current && (
        <section className="col" style={{ gap: 14 }} aria-label={`Chặng ${stageIdx + 1}`}>
          <div className="row row--between" style={{ alignItems: "baseline" }}>
            <h2 className="h4">{current.title}</h2>
            <span className="bb num">
              {done}/{current.words.length}
            </span>
          </div>
          {chest && (
            <Btn
              level="yellow"
              icon={Gift}
              onClick={() => {
                const p = claimChest(`${current.id}-chest-${chest}`);
                setProgress(p);
                signal(true, { sound: p.soundOn, vibrate: profile.vibrate });
                fireConfetti();
              }}
            >
              Mở rương: +20 XP và 1 khiên
            </Btn>
          )}
          <Faces words={current.words} lessonId={current.id} progress={progress} />
          {!(stageComplete && !stagePassed) && (
            <Btn level="tertiary" href={`/quiz?checkpoint=${current.id}`}>
              {stagePassed ? "Thi lại chặng này" : "Thi vượt chặng"}
            </Btn>
          )}
        </section>
      )}

      {lessons.length > 1 && (
        <section className="col" style={{ gap: 4 }} aria-label="Các chặng">
          <h2 className="h4">Các chặng</h2>
          <div className="lines">
            {lessons.map((l, i) => {
              if (l.id === current?.id) return null;
              const unlocked = isLessonUnlocked(progress, lessons, i);
              // Chặng chưa vượt vẫn mở xem và tập được (docs/NGHIEN_CUU_UX.md F7): ảnh xám, không treo ổ khóa.
              return (
                <Link key={l.id} href={lessonUrl(l.id)} className={unlocked ? "" : "is-new"} aria-label={unlocked ? undefined : `Chặng ${i + 1} · ${l.title}, chưa mở khóa trên lộ trình, vẫn xem được`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbUrl(l.words[0])} alt="" loading="lazy" />
                  <b>{l.title}</b>
                  <span className="num">
                    {countLearned(progress, l.words)}/{l.words.length}
                  </span>
                  <ChevronRight size={22} aria-hidden />
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {!loading && labels.length === 0 && <div className="card">Chưa có dữ liệu từ (labels.json).</div>}
      <BottomNav />
    </main>
  );
}
