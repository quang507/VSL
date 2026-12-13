"use client";

import { asset } from "@/lib/base";
import { useMemo } from "react";
import Link from "next/link";
import { Zap, Star, Lock, Trophy, Flame, Sprout, BookOpen, GraduationCap, Gem, Target, Flag, ChevronRight, Aperture, Settings, Share2 } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { Bar, Btn } from "@/components/ui";
import { useLabels } from "@/lib/useLabels";
import { useProgress } from "@/lib/useProgress";
import { useNow } from "@/lib/useNow";
import { useProfile, REGIONS } from "@/lib/profile";
import { HAS_QIPEDC } from "@/lib/qipedc";
import { useSaved } from "@/lib/saved";
import { share, WEB_URL } from "@/lib/share";
import { countLearned, dayKey, dayStreak, isLearned, levelInfo } from "@/lib/progress";
import { BADGES, earnedBadgeIds } from "@/lib/badges";

// Huy hiệu: icon + nền
const BADGE_ICON: Record<string, [typeof Star, string, string]> = {
  first: [Sprout, "var(--grn-soft)", "var(--grn-txt)"],
  words10: [BookOpen, "var(--brand-soft)", "var(--blu-txt)"],
  words25: [GraduationCap, "var(--pur-soft)", "var(--pur-txt)"],
  words50: [Trophy, "var(--yel-soft)", "var(--yel-txt)"],
  streak3: [Flame, "var(--org-soft)", "var(--org-txt)"],
  streak7: [Zap, "var(--yel-soft)", "var(--yel-txt)"],
  streak30: [Gem, "var(--cya-soft)", "var(--cya-txt)"],
  combo10: [Target, "var(--red-soft)", "var(--red-txt)"],
  level5: [Star, "var(--grn-soft)", "var(--grn-txt)"],
};
const LEVEL_NAME = ["Người mới", "Người tập ký hiệu", "Người chăm chỉ", "Người kết nối", "Người truyền cảm hứng"];
const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const COLS = 10; // khớp scripts/make_faces.py

export default function ProfilePage() {
  const { labels } = useLabels();
  const now = useNow();
  const [progress] = useProgress();
  const { profile } = useProfile();
  const { saved } = useSaved();
  const learned = countLearned(progress, labels);
  const lvl = levelInfo(progress.score);
  const earned = useMemo(() => earnedBadgeIds(progress, learned), [progress, learned]);
  const region = REGIONS.find((r) => r.id === profile.region);

  const week = useMemo(() => {
    const out: { label: string; n: number; today: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = now ? new Date(now) : new Date(1970, 0, 5);
      d.setDate(d.getDate() - i);
      out.push({ label: DOW[d.getDay()], n: progress.days[dayKey(d)] ?? 0, today: i === 0 });
    }
    return out;
  }, [progress, now]);
  const goal = progress.dailyGoal;
  const max = Math.max(goal * 1.25, ...week.map((w) => w.n));
  const H = 110;

  return (
    <main className="app app--nav app--plain">
      <header className="row row--between wrap" style={{ alignItems: "baseline", gap: "0 16px" }}>
        <h1 className="page-title">{profile.name || "Bạn"}</h1>
        <span className="bb">
          Cấp {lvl.level} · {LEVEL_NAME[Math.min(lvl.level, LEVEL_NAME.length) - 1]}
        </span>
      </header>

      {/* Cả 100 người làm mẫu: thuộc từ nào thì người đó có màu */}
      <section className="crowd bleed" role="img" aria-label={`Đã thuộc ${learned} trên ${labels.length} từ`}>
        {labels.map((w, i) => (
          <i
            key={w}
            className={isLearned(progress, w) ? "on" : ""}
            style={{
              backgroundImage: `url(${asset("/img/faces.webp")})`,
              backgroundSize: `${COLS * 100}% auto`,
              backgroundPosition: `${((i % COLS) / (COLS - 1)) * 100}% ${(Math.floor(i / COLS) / Math.max(1, Math.ceil(labels.length / COLS) - 1)) * 100}%`,
            }}
          />
        ))}
      </section>

      <section className="stats" aria-label="Thống kê">
        <div>
          <b className="num">{learned} từ</b>
          Đã thuộc
        </div>
        <div>
          <b className="num">{dayStreak(progress)} ngày</b>
          Chuỗi học
        </div>
        <div>
          <b className="num">{progress.streakFreeze ?? 2} khiên</b>
          Giữ chuỗi
        </div>
        <Link href="/tu-dien">
          <b className="num">{saved.length} từ</b>
          Đã lưu
        </Link>
      </section>

      <div className="col" style={{ gap: 8 }}>
        <div className="row row--between bb">
          <span>Lên cấp {lvl.level + 1}</span>
          <span className="num">
            {lvl.into}/{lvl.size} XP
          </span>
        </div>
        <Bar pct={lvl.pct} color="var(--yel)" h={8} />
      </div>

      <section className="col" style={{ gap: 8 }} aria-label="Hoạt động 7 ngày">
        <div className="row row--between" style={{ alignItems: "baseline" }}>
          <h2 className="h4">7 ngày qua</h2>
          <span className="bb">Mục tiêu {goal} lần/ngày</span>
        </div>
        <div style={{ position: "relative", height: H + 24 }} role="img" aria-label={`Số lần làm đúng 7 ngày: ${week.map((w) => `${w.label} ${w.n}`).join(", ")}`}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 24 + (goal / max) * H, borderTop: "2px dashed var(--yel)" }} />
          <div className="row" style={{ position: "absolute", inset: 0, alignItems: "flex-end", gap: 8 }}>
            {week.map((w, i) => (
              <div key={i} className="col col--tight grow" style={{ alignItems: "center", height: "100%", justifyContent: "flex-end" }}>
                <span className="sm num">{w.n || ""}</span>
                <span style={{ width: "100%", maxWidth: 44, height: Math.max(4, (w.n / max) * H), borderRadius: 8, background: w.n >= goal ? "var(--btn)" : w.n ? "var(--brand-soft)" : "var(--sunk)" }} />
                <span className="sm" style={{ color: w.today ? "var(--acc)" : undefined, fontWeight: w.today ? 800 : 600 }}>
                  {w.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="col" style={{ gap: 14 }} aria-label="Huy hiệu">
        <div className="row row--between" style={{ alignItems: "baseline" }}>
          <h2 className="h4">Thành tích</h2>
          <span className="bb num">
            {earned.size}/{BADGES.length}
          </span>
        </div>
        <div className="ach">
          {BADGES.map((b) => {
            const got = earned.has(b.id);
            const [I, bg, fg] = BADGE_ICON[b.id] ?? [Star, "var(--brand-soft)", "var(--acc)"];
            return (
              <div key={b.id} title={b.desc}>
                <span className="ach-ic" style={{ background: got ? bg : "var(--sunk)", color: got ? fg : "var(--txt3)" }}>
                  {got ? <I size={26} aria-hidden /> : <Lock size={22} aria-hidden />}
                </span>
                <span className="sm" style={{ color: got ? "var(--ink)" : "var(--txt2)" }}>
                  {b.title}
                </span>
                <span className="sr-only">{got ? "Đã đạt" : `Chưa đạt: ${b.desc}`}</span>
              </div>
            );
          })}
        </div>
        <Btn
          level="tertiary"
          icon={Share2}
          onClick={() => {
            void share({
              title: `${profile.name || "Tôi"} học ngôn ngữ ký hiệu trên VSLV`,
              text: `Tôi đã thuộc ${learned} từ ký hiệu và đạt Cấp ${lvl.level} trên VSLV!`,
              url: `${WEB_URL}/`,
            }).then((r) => {
              if (r === "copied") alert("Đã sao chép, dán vào tin nhắn để gửi.");
            });
          }}
        >
          Chia sẻ kết quả
        </Btn>
      </section>

      <section className="col" style={{ gap: 4 }}>
        <h2 className="h4">Thiết lập</h2>
        <nav className="lines" aria-label="Thiết lập">
          {HAS_QIPEDC && (
            <Link href="/cai-dat">
              <Flag size={24} aria-hidden />
              <b>Vùng ký hiệu</b>
              <span>{region?.name ?? "Toàn quốc"}</span>
              <ChevronRight size={22} aria-hidden />
            </Link>
          )}
          <Link href="/cai-dat">
            <Target size={24} aria-hidden />
            <b>Mục tiêu mỗi ngày</b>
            <span>{goal} lần</span>
            <ChevronRight size={22} aria-hidden />
          </Link>
          <Link href="/quyen-rieng-tu">
            <Aperture size={24} aria-hidden />
            <b>Camera &amp; quyền riêng tư</b>
            <ChevronRight size={22} aria-hidden />
          </Link>
          <Link href="/cai-dat">
            <Settings size={24} aria-hidden />
            <b>Cài đặt khác</b>
            <ChevronRight size={22} aria-hidden />
          </Link>
        </nav>
      </section>
      <BottomNav />
    </main>
  );
}
