"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { Bar, Btn } from "@/components/ui";
import { useLabels } from "@/lib/useLabels";
import { useProgress } from "@/lib/useProgress";
import { dueWords } from "@/lib/progress";
import { HAS_QIPEDC } from "@/lib/qipedc";
import { practiceUrl } from "@/lib/nav";
import { thumbUrl } from "@/lib/theme";

const face = (w: string, cls = "") => (
  // eslint-disable-next-line @next/next/no-img-element
  <img key={w} src={thumbUrl(w)} alt="" className={cls} loading="lazy" />
);

/** Ảnh nhỏ đầu dòng cho thấy bài đó chơi kiểu gì, ghép từ người làm mẫu thật */
const MODES: { href: string; t: string; pv: ReactNode }[] = [
  { href: "/the-ghi-nho", t: "Thẻ ghi nhớ", pv: <><i className="pv-back" />{face("Chấp nhận", "pv-card")}</> },
  { href: "/quiz", t: "Đố vui", pv: <>{face("Xin lỗi")}<b>?</b></> },
  { href: "/tinh-huong", t: "Chọn video đúng", pv: <>{face("Đồng ý")}{face("Vâng lời", "pv-pick")}</> },
  { href: "/tu-dien", t: "Chọn từ", pv: <>{face("Chào", "pv-wide")}<i className="pv-frame" /></> },
  { href: "/do-nguoi-than", t: "Chơi 2 người", pv: <>{face("Mời vào")}{face("Cảm ơn")}</> },
  { href: "/cau", t: "Câu giao tiếp", pv: <>{face("Chào")}{face("Bạn thân")}{face("Giúp")}</> },
  { href: "/dich", t: "Dịch ký hiệu", pv: <>{face("Nhà")}<b>Nhà</b></> },
  ...(HAS_QIPEDC ? [{ href: "/tu-dien?tab=abc", t: "Bảng chữ cái & Chữ số", pv: <b>A 1</b> }] : []),
];

export default function PracticeHub() {
  const { labels } = useLabels();
  const [progress] = useProgress();
  const due = useMemo(() => dueWords(progress, labels), [progress, labels]);

  // Từ yếu: đã luyện nhưng tỉ lệ đúng thấp nhất
  const weak = useMemo(
    () =>
      Object.entries(progress.words)
        .filter(([w, s]) => labels.includes(w) && s.attempts > 0 && s.correct / s.attempts < 0.7)
        .sort((a, b) => a[1].correct / a[1].attempts - b[1].correct / b[1].attempts)
        .slice(0, 4),
    [progress, labels]
  );
  const combo = Math.min(progress.bestStreak, 10);

  return (
    <main className="app app--nav app--plain">
      <h1 className="page-title">Luyện tập</h1>

      {due.length > 0 && (
        <section className="due bleed" aria-label="Từ cần ôn">
          {due.length >= 3 && (
            <div className="due-faces" aria-hidden>
              {due.slice(0, 3).map((w) => face(w))}
            </div>
          )}
          <div className="due-act">
            <h2>{due.length} từ cần ôn</h2>
            <Btn level="yellow" size="md" block={false} href="/quiz?mode=review">
              Ôn ngay
            </Btn>
          </div>
        </section>
      )}

      <nav className="lines lines--pv" aria-label="Kiểu luyện tập">
        {MODES.map((m) => (
          <Link key={m.href} href={m.href}>
            <span className="pv" aria-hidden>
              {m.pv}
            </span>
            <b>{m.t}</b>
            <ChevronRight size={22} aria-hidden />
          </Link>
        ))}
      </nav>

      {weak.length > 0 && (
        <section className="col" style={{ gap: 4 }} aria-label="Từ hay làm sai">
          <h2 className="h4">Từ hay làm sai</h2>
          <div className="lines">
            {weak.map(([w, s]) => (
              <Link key={w} href={practiceUrl(w)}>
                {face(w)}
                <b>{w}</b>
                <span className="num">
                  Đúng {s.correct}/{s.attempts}
                </span>
                <ChevronRight size={22} aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="col" style={{ gap: 8 }} aria-label="Thử thách">
        <div className="row row--between" style={{ alignItems: "baseline" }}>
          <h2 className="h4">Làm đúng 10 lần liên tiếp</h2>
          <span className="bb num">{combo}/10</span>
        </div>
        <Bar pct={combo * 10} h={8} color="var(--yel)" />
      </section>
      <BottomNav />
    </main>
  );
}
