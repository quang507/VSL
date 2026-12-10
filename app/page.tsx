"use client";

import { asset } from "@/lib/base";
import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, ChevronRight, Lock, MessageCircle, Play, Map, Star, Sparkles, Gift, RotateCcw, AlertTriangle, ShieldCheck } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import LoopVideo from "@/components/LoopVideo";
import { Bar, Btn } from "@/components/ui";
import { buildLessons } from "@/lib/lessons";
import { useLabels } from "@/lib/useLabels";
import { useProgress } from "@/lib/useProgress";
import { useProfile } from "@/lib/profile";
import { countLearned, dayStreak, isLearned, todayCount, dueWords, isCheckpointPassed, isLessonUnlocked, isChestClaimed, claimChest, setDailyGoal } from "@/lib/progress";
import { fireConfetti, signal } from "@/lib/feedback";
import { lessonUrl, practiceUrl } from "@/lib/nav";
import { thumbUrl } from "@/lib/theme";

// Hỏi sau 3 từ đầu tiên, không hỏi lúc mới mở app (docs/NGHIEN_CUU_UX.md mục 8)
const GOALS = [
  { v: 3, t: "Nhẹ nhàng" },
  { v: 5, t: "Đều đặn" },
  { v: 10, t: "Nghiêm túc" },
  { v: 15, t: "Tăng tốc" },
];
const ASK_GOAL_AFTER = 3;

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
}

/** Figma · Học một bài · "01 Lộ trình" (258:7362) */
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

  return (
    <main className="app app--nav" style={{ gap: 24 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="deco-cloud" src={asset("/img/figma/cloud.webp")} alt="" style={{ top: 0, right: -30 }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="deco-wave" src={asset("/img/figma/wave.svg")} alt="" style={{ top: 640 }} />

      <header className="row row--between">
        <div className="col" style={{ gap: 4, position: "relative" }}>
          <span className="bm" style={{ fontSize: 14, fontWeight: 400 }}>
            {greeting()}
            {profile.name ? `, ${profile.name}` : ""}
          </span>
          <h1 className="h1">Lộ trình học</h1>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="deco-sparkle" src={asset("/img/figma/sparkle.svg")} alt="" style={{ left: 140, top: 18 }} />
        </div>
        <Link href="/ho-so" className="badge badge--yel" style={{ height: 44, padding: "0 14px" }} aria-label={`Chuỗi ${streak} ngày, xem hồ sơ`}>
          Chuỗi {streak} ngày
        </Link>
      </header>

      {/* 1. Hộp ôn tập thông minh (Daily SRS Review Banner) */}
      {(() => {
        const dueList = dueWords(progress, labels);
        if (dueList.length === 0) return null;
        return (
          <section
            className="card"
            style={{
              background: "linear-gradient(135deg, var(--yel-soft), var(--brand-soft))",
              borderColor: "transparent",
              padding: "16px 18px",
              boxShadow: "var(--shadow-tile)",
              gap: 12,
            }}
            aria-label="Cần ôn tập hôm nay"
          >
            <div className="row row--between" style={{ alignItems: "center" }}>
              <div className="row" style={{ gap: 10, alignItems: "center" }}>
                <span
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: "var(--yel)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--yel-txt)",
                  }}
                  aria-hidden
                >
                  <RotateCcw size={22} />
                </span>
                <div className="col col--tight">
                  <span className="bb" style={{ fontSize: 16, color: "var(--txt)" }}>
                    Hộp ôn tập hôm nay
                  </span>
                  <span className="sm" style={{ color: "var(--txt2)" }}>
                    {dueList.length} từ cần củng cố trí nhớ
                  </span>
                </div>
              </div>
              <Btn href="/the-ghi-nho" size="sm" style={{ minHeight: 44, padding: "0 14px", fontWeight: 700 }}>
                Ôn ngay
              </Btn>
            </div>
          </section>
        );
      })()}

      {/* Tiếp tục học */}
      {current && nextWord && !stageComplete && (
        <section className="continue" aria-label="Tiếp tục học">
          <div className="col grow" style={{ gap: 8, minWidth: 0 }}>
            <span className="badge badge--s badge--acc">Bài {String(curWordIdx + 1).padStart(2, "0")}</span>
            <h2 className="h2">{nextWord}</h2>
            <span className="t-sub">{current.words.length - done > 1 ? `Còn ${current.words.length - done} ký hiệu nữa` : "Ký hiệu cuối của chặng"}</span>
            <Btn href={practiceUrl(nextWord, current.id)} size="md" block={false} style={{ minHeight: 44, fontSize: 14, padding: "0 16px", width: "fit-content", boxShadow: "none" }}>
              Học tiếp <ArrowRight size={20} aria-hidden />
            </Btn>
          </div>
          <div className="continue-media">
            <LoopVideo word={nextWord} style={{ width: "100%", height: "100%", borderRadius: 0 }} />
          </div>
        </section>
      )}

      {/* Sẵn sàng vượt chặng: đã học hết từ nhưng chưa đạt Checkpoint → thay cho "Tiếp tục học" */}
      {current && stageComplete && !stagePassed && (
        <Link
          href={`/quiz?checkpoint=${current.id}`}
          className="card"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            padding: "16px 18px",
            background: "linear-gradient(135deg, var(--yel-soft), var(--org-soft))",
            borderColor: "transparent",
            boxShadow: "var(--shadow-tile)",
            textDecoration: "none",
          }}
          aria-label={`Sẵn sàng vượt chặng ${current.title}: thi đạt 80% để mở khóa chặng tiếp theo`}
        >
          <span style={{ width: 48, height: 48, borderRadius: "50%", background: "var(--org)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", flex: "none" }} aria-hidden>
            <ShieldCheck size={26} />
          </span>
          <span className="col col--tight grow" style={{ minWidth: 0 }}>
            <span className="bb" style={{ fontSize: 16, color: "var(--txt)" }}>Sẵn sàng vượt chặng!</span>
            <span className="sm" style={{ color: "var(--txt2)" }}>Đã học hết từ trong chặng. Thi đạt ≥80% để mở khóa chặng tiếp theo.</span>
          </span>
          <ArrowRight size={22} color="var(--org-txt)" aria-hidden style={{ flex: "none" }} />
        </Link>
      )}

      {/* Mục tiêu hôm nay: người mới chọn mức sau khi đã ký đúng vài từ */}
      {profile.goalAsked === false && countLearned(progress, labels) >= ASK_GOAL_AFTER ? (
        <section className="goal" aria-labelledby="goal-ask">
          <span id="goal-ask" className="bb" style={{ color: "var(--ink)" }}>
            Bạn đã thuộc {countLearned(progress, labels)} từ. Mỗi ngày muốn ký đúng bao nhiêu lần?
          </span>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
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
          <span className="sm">Đổi lại được trong Cài đặt.</span>
        </section>
      ) : (
      <section className="goal" aria-label="Mục tiêu hôm nay">
        <div className="goal-row">
          <span style={{ color: "var(--ink)" }}>Mục tiêu hôm nay</span>
          <span style={{ color: "var(--acc)" }} className="num">
            {Math.min(today, goal)} / {goal} lần ký đúng
          </span>
        </div>
        <Bar pct={(today / goal) * 100} h={8} color="var(--brand)" />
      </section>
      )}

      {/* Chặng hiện tại: Bản đồ lộ trình học Lingvano Node Roadmap */}
      {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 74, borderRadius: 20 }} />)}
      {current && (
        <section className="col" style={{ gap: 16 }} aria-label={`Bản đồ chặng ${stageIdx + 1}`}>
          <div className="card" style={{ padding: "16px 18px", background: "var(--surface)", boxShadow: "var(--shadow-tile)", gap: 10 }}>
            <div className="row row--between" style={{ alignItems: "center" }}>
              <div className="row" style={{ gap: 8, alignItems: "center" }}>
                <span className="badge badge--s badge--acc">Chặng {stageIdx + 1}</span>
                <h2 className="h4" style={{ color: "var(--ink)", margin: 0 }}>
                  {current.title}
                </h2>
              </div>
              <span className="t-sub num" style={{ color: "var(--acc)", fontWeight: 700 }}>
                {done}/{current.words.length} bài
              </span>
            </div>
            <Bar pct={(done / current.words.length) * 100} h={6} color="var(--brand)" />
          </div>

          {/* Node Map đường mòn uốn lượn phong cách Lingvano */}
          <div
            className="col"
            style={{
              position: "relative",
              padding: "16px 0 24px",
              gap: 20,
              alignItems: "center",
            }}
          >
            {/* Đường ray kết nối chính giữa */}
            <div
              style={{
                position: "absolute",
                top: 30,
                bottom: 30,
                width: 6,
                background: "var(--line)",
                borderRadius: 4,
                zIndex: 0,
              }}
            />

            {current.words.map((w, i) => {
              const ok = learned(w);
              const isCur = i === curWordIdx && !ok;
              // Không khoá từng từ: người đã biết ký tự chọn từ muốn tập (docs/NGHIEN_CUU_UX.md F7). Chặng vẫn mở bằng bài vượt chặng.
              const locked = false;
              // Zigzag shift so le kiểu Lingvano: giữa -> lệch trái -> lệch phải
              const offset = i % 3 === 1 ? -42 : i % 3 === 2 ? 42 : 0;
              // Rương báu sau mỗi 4 bài: id ổn định theo chặng để không nhận thưởng lại
              const chestId = `${current.id}-chest-${Math.floor((i + 1) / 4)}`;
              const chestClaimed = isChestClaimed(progress, chestId);

              return (
                <div
                  key={w}
                  style={{
                    position: "relative",
                    zIndex: 1,
                    transform: `translateX(${offset}px)`,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {locked ? (
                    <div
                      style={{
                        width: 68,
                        height: 68,
                        borderRadius: "50%",
                        background: "var(--sunk)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "var(--txt2)",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
                        border: "3px solid var(--surface)",
                      }}
                      title={`${w} (Chưa mở)`}
                      role="img"
                      aria-label={`Bài ${w} chưa mở`}
                    >
                      <Lock size={24} aria-hidden />
                    </div>
                  ) : (
                    <Link
                      href={practiceUrl(w, current.id)}
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: "50%",
                        background: ok
                          ? "var(--pos)"
                          : isCur
                          ? "var(--brand)"
                          : "var(--surface)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: ok || isCur ? "#fff" : "var(--acc)",
                        boxShadow: isCur
                          ? "0 0 0 6px var(--brand-soft), 0 8px 24px rgba(44, 99, 196, 0.35)"
                          : "0 6px 18px rgba(0,0,0,0.1)",
                        border: "3px solid #fff",
                        textDecoration: "none",
                        transition: "transform 0.2s ease",
                      }}
                      aria-label={`Bài học ${w}, ${ok ? "đã hoàn thành" : "bắt đầu học"}`}
                    >
                      {ok ? (
                        <CheckCircle2 size={32} color="#fff" aria-hidden />
                      ) : isCur ? (
                        <Play size={28} fill="#fff" color="#fff" aria-hidden style={{ marginLeft: 3 }} />
                      ) : (
                        <Star size={26} fill="var(--acc)" color="var(--acc)" aria-hidden />
                      )}
                    </Link>
                  )}
                  <span
                    className="bb"
                    style={{
                      fontSize: 13,
                      background: isCur ? "var(--brand-soft)" : "var(--surface)",
                      color: isCur ? "var(--blu-txt)" : locked ? "var(--txt2)" : "var(--txt)",
                      padding: "2px 10px",
                      borderRadius: 12,
                      boxShadow: "var(--shadow-tile)",
                      maxWidth: 110,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontWeight: isCur ? 700 : 600,
                    }}
                  >
                    {w}
                  </span>
                  {/* Rương báu mở quà (Treasure Chest Milestone) phong cách Lingvano sau mỗi 3 bài */}
                  {(i + 1) % 4 === 0 && (
                    <div
                      style={{
                        position: "relative",
                        zIndex: 1,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 6,
                        marginTop: 10,
                        marginBottom: 10,
                      }}
                    >
                      <button
                        type="button"
                        disabled={!ok || chestClaimed}
                        style={{
                          width: 64,
                          height: 64,
                          borderRadius: 20,
                          background: !ok ? "var(--sunk)" : chestClaimed ? "var(--pos)" : "var(--yel)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: ok ? "var(--yel-txt)" : "var(--txt2)",
                          boxShadow: ok ? "0 8px 24px rgba(252, 207, 72, 0.45)" : "none",
                          border: "3px solid #fff",
                          cursor: ok && !chestClaimed ? "pointer" : "default",
                        }}
                        onClick={() => {
                          if (!ok || chestClaimed) return;
                          const p = claimChest(chestId);
                          setProgress(p);
                          signal(true, { sound: p.soundOn, vibrate: profile.vibrate });
                          fireConfetti();
                        }}
                        aria-label={
                          !ok
                            ? `Rương thưởng mốc ${Math.floor((i + 1) / 4)} (chưa mở)`
                            : chestClaimed
                            ? `Rương thưởng mốc ${Math.floor((i + 1) / 4)} (đã nhận)`
                            : `Mở rương thưởng mốc ${Math.floor((i + 1) / 4)}: +20 XP và 1 khiên`
                        }
                      >
                        {chestClaimed ? <CheckCircle2 size={28} color="#fff" aria-hidden /> : <Gift size={28} aria-hidden />}
                      </button>
                      <span className="sm num" style={{ fontSize: 11, fontWeight: 700, color: !ok ? "var(--txt2)" : chestClaimed ? "var(--grn-txt)" : "var(--org-txt)" }}>
                        {!ok ? "Rương khóa" : chestClaimed ? "Đã nhận ✓" : "Mở rương"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Trạm kiểm soát vượt chặng (Lingvano Unit Checkpoint Exam) */}
            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8,
                marginTop: 20,
              }}
            >
              <Link
                href={`/quiz?checkpoint=${current.id}`}
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: "50%",
                  background: stagePassed ? "linear-gradient(135deg, #10b981, #059669)" : "linear-gradient(135deg, #f59e0b, #d97706)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  boxShadow: "0 10px 28px rgba(217, 119, 6, 0.4)",
                  border: "4px solid #fff",
                  textDecoration: "none",
                }}
                aria-label="Thi vượt chặng Unit Checkpoint"
              >
                <ShieldCheck size={36} color="#fff" aria-hidden />
              </Link>
              <div className="col col--tight" style={{ alignItems: "center" }}>
                <span className="bb" style={{ fontSize: 14, color: "var(--txt)" }}>
                  {stagePassed ? "Đã vượt chặng" : "Thi vượt chặng"}
                </span>
                <span className="sm num" style={{ color: stagePassed ? "var(--grn-txt)" : "var(--org-txt)", fontWeight: 700 }}>
                  {stagePassed ? "Đã mở khóa chặng kế ✓" : stageComplete ? "Sẵn sàng · Đạt 80%" : "Unit Checkpoint · Đạt 80%"}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Các chặng khác */}
      {lessons.length > 1 && (
        <section className="col" style={{ gap: 12 }} aria-label="Các chặng">
          <h2 className="sub">Các chặng</h2>
          {lessons.map((l, i) => {
            if (l.id === current?.id) return null;
            const d = countLearned(progress, l.words);
            const complete = d === l.words.length;
            const unlocked = isLessonUnlocked(progress, lessons, i);
            // Chặng chưa mở khóa: phải vượt Checkpoint chặng ngay trước. Hiển thị khóa, không bấm được.
            if (!unlocked) {
              return (
                <div key={l.id} className="lrow" style={{ opacity: 0.6, cursor: "not-allowed" }} aria-disabled="true" aria-label={`Chặng ${i + 1} · ${l.title} — chưa mở khóa, hãy vượt chặng ${i} trước`}>
                  <span className="thumb" style={{ background: "var(--sunk)", color: "var(--txt2)", display: "flex", alignItems: "center", justifyContent: "center" }} aria-hidden>
                    <Lock size={22} />
                  </span>
                  <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
                    <span className="t-title">
                      Chặng {i + 1} · {l.title}
                    </span>
                    <span className="t-sub" style={{ color: "var(--txt2)" }}>
                      Vượt chặng {i} (đạt 80%) để mở khóa
                    </span>
                  </span>
                  <Lock size={20} color="var(--txt3)" aria-hidden />
                </div>
              );
            }
            return (
              <Link key={l.id} href={lessonUrl(l.id)} className="lrow">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="thumb" src={thumbUrl(l.words[0])} alt="" loading="lazy" />
                <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
                  <span className="t-title">
                    Chặng {i + 1} · {l.title}
                  </span>
                  <span className="t-sub num">
                    {d}/{l.words.length} từ
                  </span>
                </span>
                {complete ? <CheckCircle2 size={28} fill="var(--pos)" color="#fff" aria-label="Đã xong" /> : <ChevronRight size={22} color="var(--txt3)" aria-hidden />}
              </Link>
            );
          })}
          <Link href="/cau" className="lrow">
            <span className="thumb" style={{ background: "var(--pur-soft)", color: "var(--pur-txt)" }}>
              <MessageCircle size={22} aria-hidden />
            </span>
            <span className="col grow" style={{ gap: 2, minWidth: 0 }}>
              <span className="t-title">Câu giao tiếp</span>
              <span className="t-sub">59 câu: chào hỏi, đi khám, mua sắm…</span>
            </span>
            <ChevronRight size={22} color="var(--txt3)" aria-hidden />
          </Link>
        </section>
      )}
      {!loading && labels.length === 0 && <div className="card">Chưa có dữ liệu từ (labels.json).</div>}
      <BottomNav />
    </main>
  );
}
